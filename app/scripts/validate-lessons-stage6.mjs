// Stage 6: validate generated lesson JSON before MDX rendering/publishing.
//
// Deterministic checks:
//   - every claim has source_ids
//   - legal/numeric/safety obligation wording has citations
//   - official questions are attached and valid
//   - visual_spec exists
//   - generated lessons are not near-duplicates
//
// LLM judge:
//   For each claim/source pair, ask a second model whether the cited source
//   fully supports the claim. Only "supported" passes.
//
// Non-LLM mode exists for local development:
//   npm run validate:lessons:stage6:no-llm
//
// Publishing should use the default command with OPENAI_API_KEY configured.
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { loadEnvFiles, requireOpenAiApiKey } from "./load-env.mjs";

const here = path.dirname(fileURLToPath(import.meta.url));
const appRoot = path.resolve(here, "..");
loadEnvFiles([path.resolve(appRoot, "..", ".env"), path.join(appRoot, ".env")]);
const contentDir = path.join(appRoot, "data", "content");
const generatedRoot = path.join(contentDir, "generated_lessons");
const lessonsDir = path.join(generatedRoot, "lessons");
const validationDir = path.join(generatedRoot, "validation");

const sourceChunksPath = path.join(contentDir, "source_chunks.json");
const questionsPath = path.join(contentDir, "questions.json");
const reportPath = path.join(validationDir, "validation_report.json");
const cachePath = path.join(validationDir, "claim_support_cache.json");

const LEGAL_WORD_RE =
  /(?:חייב(?:ת|ים|ות)?|אסור(?:ה|ים|ות)?|מותר(?:ת|ים|ות)?|רשאי(?:ת|ם|ות)?|חובה|קמ["״']ש|מטר(?:ים)?|שנים|שנה)/;

const REQUIRED_KEYS = [
  "goal",
  "plain_explanation",
  "must_remember_rules",
  "decision_steps",
  "example_scenario",
  "common_trap",
  "related_signs",
  "official_question_ids",
  "claims",
  "visual_spec",
];

const STOPWORDS = new Set([
  "את",
  "או",
  "אם",
  "אין",
  "אל",
  "על",
  "עם",
  "של",
  "כל",
  "לא",
  "כן",
  "רק",
  "יש",
  "הוא",
  "היא",
  "זה",
  "זו",
  "מה",
  "מי",
  "מתי",
  "כיצד",
  "האם",
  "לפי",
  "לפני",
  "אחרי",
  "בכל",
  "דרך",
  "רכב",
  "נהג",
  "נוהג",
  "תלמיד",
  "שיעור",
  "הנהג",
]);

const args = parseArgs(process.argv.slice(2));
const noLlm = args.has("no-llm");
const continueOnError = args.has("continue-on-error") || args.has("continue");
const requestedLesson = args.get("lesson");
const duplicateThreshold = args.has("duplicate-threshold")
  ? Number(args.get("duplicate-threshold"))
  : 0.9;
const maxSourceChars = args.has("max-source-chars")
  ? Number(args.get("max-source-chars"))
  : 3000;
const judgeConcurrency = args.has("judge-concurrency")
  ? Math.max(1, Number(args.get("judge-concurrency")))
  : 6;
const requestTimeoutMs = args.has("request-timeout-ms")
  ? Math.max(1000, Number(args.get("request-timeout-ms")))
  : 60000;
const judgeRetries = args.has("judge-retries")
  ? Math.max(0, Number(args.get("judge-retries")))
  : 2;
const judgeModel =
  args.get("judge-model") ?? process.env.OPENAI_JUDGE_MODEL ?? process.env.OPENAI_MODEL ?? "gpt-5.4";
const baseUrl = (args.get("base-url") ?? process.env.OPENAI_BASE_URL ?? "https://api.openai.com/v1").replace(
  /\/$/,
  "",
);

fs.mkdirSync(validationDir, { recursive: true });

const sourceChunks = readJson(sourceChunksPath).chunks;
const questions = readJson(questionsPath).questions;
const sourceById = new Map(sourceChunks.map((chunk) => [chunk.chunk_id, chunk]));
const validQuestionIds = new Set(questions.map((question) => question.id));
const cache = fs.existsSync(cachePath) ? readJson(cachePath) : { version: 1, entries: {} };

const lessonFiles = listLessonFiles();
const report = {
  version: 1,
  generated_at: new Date().toISOString(),
  lesson_count: lessonFiles.length,
  judge: {
    enabled: !noLlm,
    model: !noLlm ? judgeModel : null,
    base_url: !noLlm ? baseUrl : null,
    cache_path: rel(cachePath),
    concurrency: !noLlm ? judgeConcurrency : null,
    request_timeout_ms: !noLlm ? requestTimeoutMs : null,
    retries: !noLlm ? judgeRetries : null,
  },
  duplicate_threshold: duplicateThreshold,
  summary: {
    accepted: 0,
    rejected: 0,
    warnings: 0,
    errors: 0,
    blocked_missing_api_key: false,
    llm_claim_checks: 0,
    cached_claim_checks: 0,
  },
  lessons: [],
  duplicate_pairs: [],
};

if (!lessonFiles.length) {
  report.note =
    "No generated lesson JSON files found. Run stage 5 without --dry-run before validation.";
  writeJson(reportPath, report);
  writeJson(cachePath, cache);
  console.log(`No generated lessons found. Wrote empty validation report to ${rel(reportPath)}`);
  process.exit(0);
}

const lessonResults = [];
for (const [index, lessonFile] of lessonFiles.entries()) {
  try {
    const wrapper = readJson(lessonFile);
    const normalized = normalizeGeneratedLesson(wrapper, lessonFile);
    if (!noLlm) {
      console.log(
        `[${index + 1}/${lessonFiles.length}] validating ${normalized.lesson_id} (${normalized.lesson.claims?.length ?? 0} claims)`,
      );
    }
    const result = await validateLesson(normalized);
    lessonResults.push(result);
  } catch (error) {
    const result = {
      lesson_id: path.basename(lessonFile, ".json"),
      title: null,
      file: rel(lessonFile),
      status: "rejected",
      issues: [
        {
          code: "parse_or_validation_error",
          severity: "error",
          message: String(error?.message ?? error),
        },
      ],
      warnings: [],
    };
    lessonResults.push(result);
    if (!continueOnError) {
      applyDuplicateChecks(lessonResults);
      attachFinalResults(report, lessonResults);
      finalizeAndExit(report, cache, 1);
    }
  }
}

applyDuplicateChecks(lessonResults);
attachFinalResults(report, lessonResults);

writeJson(cachePath, cache);
finalizeAndExit(report, cache, report.summary.rejected ? 1 : 0);

function parseArgs(argv) {
  const map = new Map();
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (!arg.startsWith("--")) continue;
    const key = arg.slice(2);
    const next = argv[i + 1];
    if (!next || next.startsWith("--")) {
      map.set(key, true);
    } else {
      map.set(key, next);
      i += 1;
    }
  }
  return map;
}

function readJson(filePath) {
  return JSON.parse(fs.readFileSync(filePath, "utf8"));
}

function writeJson(filePath, value) {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  fs.writeFileSync(filePath, JSON.stringify(value, null, 2) + "\n", "utf8");
}

function rel(filePath) {
  return path.relative(appRoot, filePath);
}

function listLessonFiles() {
  if (!fs.existsSync(lessonsDir)) return [];
  let files = fs
    .readdirSync(lessonsDir)
    .filter((file) => file.endsWith(".json"))
    .map((file) => path.join(lessonsDir, file))
    .sort();
  if (requestedLesson) {
    files = files.filter((file) => path.basename(file, ".json") === requestedLesson);
    if (!files.length) throw new Error(`Unknown generated lesson file: ${requestedLesson}`);
  }
  return files;
}

function normalizeGeneratedLesson(wrapper, filePath) {
  const lesson = wrapper.lesson && typeof wrapper.lesson === "object" ? wrapper.lesson : wrapper;
  const lessonId = wrapper.lesson_id ?? lesson.lesson_id ?? path.basename(filePath, ".json");
  const title = wrapper.title ?? lesson.title ?? lesson.topic ?? null;
  const subject = wrapper.subject ?? lesson.subject ?? null;
  const allowedSourceIds = new Set(wrapper.source_chunk_ids ?? []);
  const allowedQuestionIds = new Set(wrapper.official_question_ids ?? []);

  return {
    lesson_id: lessonId,
    title,
    subject,
    file: filePath,
    lesson,
    allowedSourceIds,
    allowedQuestionIds,
  };
}

async function validateLesson(item) {
  const issues = [];
  const warnings = [];
  const lesson = item.lesson;

  if (!lesson || typeof lesson !== "object" || Array.isArray(lesson)) {
    issues.push(error("lesson_not_object", "Generated lesson must be a JSON object."));
    return baseResult(item, issues, warnings);
  }

  for (const key of REQUIRED_KEYS) {
    if (!(key in lesson)) issues.push(error("missing_key", `Missing top-level key: ${key}`));
  }

  validateOfficialQuestions(item, issues);
  validateVisualSpec(item, issues);
  validateClaims(item, issues);
  validateLegalWords(item, issues);

  if (!noLlm && lesson.claims?.length) {
    await validateClaimSupportWithJudge(item, issues, warnings);
  } else if (noLlm && lesson.claims?.length) {
    warnings.push({
      code: "claim_support_judge_skipped",
      message: "LLM citation-support judge was skipped because --no-llm was used.",
    });
  }

  return baseResult(item, issues, warnings);
}

function baseResult(item, issues, warnings) {
  return {
    lesson_id: item.lesson_id,
    title: item.title,
    subject: item.subject,
    file: rel(item.file),
    status: "pending",
    issues,
    warnings,
    text_for_duplicate_check: lessonTextForDuplicateCheck(item.lesson),
  };
}

function error(code, message, extra = {}) {
  return { code, severity: "error", message, ...extra };
}

function validateOfficialQuestions(item, issues) {
  const ids = item.lesson.official_question_ids;
  if (!Array.isArray(ids) || ids.length === 0) {
    issues.push(error("missing_official_questions", "official_question_ids must be a non-empty array."));
    return;
  }

  for (const id of ids.map(String)) {
    if (!validQuestionIds.has(id)) {
      issues.push(error("unknown_official_question", `Unknown official question id: ${id}`));
    }
    if (item.allowedQuestionIds.size && !item.allowedQuestionIds.has(id)) {
      issues.push(
        error(
          "official_question_not_in_generation_input",
          `Question ${id} was not provided to the generation prompt.`,
        ),
      );
    }
  }
}

function validateVisualSpec(item, issues) {
  const visualSpec = item.lesson.visual_spec;
  if (!visualSpec || typeof visualSpec !== "object" || Array.isArray(visualSpec)) {
    issues.push(error("missing_visual_spec", "visual_spec must be an object."));
    return;
  }
  if (!visualSpec.type || typeof visualSpec.type !== "string") {
    issues.push(error("invalid_visual_spec", "visual_spec.type must be a non-empty string."));
  }
}

function validateClaims(item, issues) {
  const claims = item.lesson.claims;
  if (!Array.isArray(claims)) {
    issues.push(error("claims_not_array", "claims must be an array."));
    return;
  }

  for (const [index, claim] of claims.entries()) {
    if (!claim || typeof claim !== "object") {
      issues.push(error("invalid_claim", `claims[${index}] must be an object.`));
      continue;
    }
    const text = String(claim.text ?? "").trim();
    if (!text) issues.push(error("empty_claim", `claims[${index}] has no text.`));
    if (claim.needs_source === true) {
      issues.push(error("claim_needs_source", `claims[${index}] is marked needs_source.`));
    }
    validateSourceIds(
      item,
      claim.source_ids,
      `claims[${index}]`,
      "claim_missing_source_ids",
      issues,
    );
  }
}

function validateLegalWords(item, issues) {
  walkTextObjects(item.lesson, (node, pathParts) => {
    if (!node || typeof node !== "object" || Array.isArray(node)) return;
    if (typeof node.text !== "string") return;
    if (!LEGAL_WORD_RE.test(node.text)) return;
    validateSourceIds(
      item,
      node.source_ids,
      pathParts.join("."),
      "legal_word_without_citation",
      issues,
      `Legal/numeric/obligation wording appears without valid source_ids: "${excerpt(node.text)}"`,
    );
  });
}

function validateSourceIds(item, sourceIds, pathLabel, code, issues, customMessage = null) {
  if (!Array.isArray(sourceIds) || sourceIds.length === 0) {
    issues.push(
      error(code, customMessage ?? `${pathLabel} must include a non-empty source_ids array.`, {
        path: pathLabel,
      }),
    );
    return false;
  }

  let ok = true;
  for (const sourceId of sourceIds) {
    if (!sourceById.has(sourceId)) {
      issues.push(error("unknown_source_id", `${pathLabel} references unknown source_id: ${sourceId}`));
      ok = false;
    }
    if (item.allowedSourceIds.size && !item.allowedSourceIds.has(sourceId)) {
      issues.push(
        error(
          "source_id_not_in_generation_input",
          `${pathLabel} references source_id not provided to prompt: ${sourceId}`,
        ),
      );
      ok = false;
    }
  }
  return ok;
}

async function validateClaimSupportWithJudge(item, issues, warnings) {
  try {
    requireOpenAiApiKey();
  } catch (validationError) {
    report.summary.blocked_missing_api_key = true;
    issues.push(
      error(
        "missing_openai_api_key",
        `${validationError.message} Use --no-llm only for local deterministic checks.`,
      ),
    );
    return;
  }

  const tasks = [];
  for (const [claimIndex, claim] of item.lesson.claims.entries()) {
    if (!claim || typeof claim !== "object") continue;
    if (!Array.isArray(claim.source_ids) || !claim.source_ids.length) continue;
    const claimText = String(claim.text ?? "").trim();
    if (!claimText) continue;

    for (const sourceId of claim.source_ids) {
      const source = sourceById.get(sourceId);
      if (!source) continue;
      tasks.push(async () => ({
        claimIndex,
        sourceId,
        judgment: await judgeClaimSupport(claimText, source),
      }));
    }
  }

  const judgments = await runWithConcurrency(tasks, judgeConcurrency);
  for (const { claimIndex, sourceId, judgment } of judgments) {
    if (judgment.from_cache) report.summary.cached_claim_checks += 1;
    else report.summary.llm_claim_checks += 1;

    if (judgment.answer !== "supported") {
      issues.push(
        error(
          "claim_not_supported_by_citation",
          `Claim ${claimIndex} is ${judgment.answer} by ${sourceId}: ${judgment.reason ?? ""}`.trim(),
          {
            claim_index: claimIndex,
            source_id: sourceId,
            judge_answer: judgment.answer,
          },
        ),
      );
    }
    if (judgment.answer === "supported" && judgment.reason) {
      warnings.push({
        code: "judge_supported_claim",
        claim_index: claimIndex,
        source_id: sourceId,
        message: judgment.reason,
      });
    }
  }
}

async function judgeClaimSupport(claimText, source) {
  const sourceText = truncate(String(source.text ?? ""), maxSourceChars);
  const key = sha256(
    JSON.stringify({
      model: judgeModel,
      claimText,
      sourceId: source.chunk_id,
      sourceText,
    }),
  );

  if (cache.entries[key]) return { ...cache.entries[key], from_cache: true };

  const prompt = `Given this claim and this cited source chunk, does the source fully support the claim?
Answer exactly one of: supported, partially_supported, unsupported.
Then provide a short reason in Hebrew.

Claim: "${claimText}"

Source:
${sourceText}`;

  const raw = await callOpenAiChatCompletion(prompt);
  const normalized = raw.toLowerCase();
  let answer = null;
  if (/\bpartially_supported\b/.test(normalized)) answer = "partially_supported";
  else if (/\bunsupported\b/.test(normalized)) answer = "unsupported";
  else if (/\bsupported\b/.test(normalized)) answer = "supported";
  if (!answer) {
    answer = "unsupported";
  }

  const entry = {
    answer,
    reason: raw.trim(),
    claim: claimText,
    source_id: source.chunk_id,
    judged_at: new Date().toISOString(),
    model: judgeModel,
  };
  cache.entries[key] = entry;
  writeJson(cachePath, cache);
  return { ...entry, from_cache: false };
}

async function callOpenAiChatCompletion(prompt) {
  let lastError = null;
  for (let attempt = 0; attempt <= judgeRetries; attempt += 1) {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), requestTimeoutMs);
    try {
      const response = await fetch(`${baseUrl}/chat/completions`, {
        method: "POST",
        signal: controller.signal,
        headers: {
          Authorization: `Bearer ${process.env.OPENAI_API_KEY}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          model: judgeModel,
          temperature: 0,
          max_completion_tokens: 180,
          messages: [
            {
              role: "system",
              content:
                "You are a strict citation-support judge. Be conservative. Return one label plus a short reason.",
            },
            { role: "user", content: prompt },
          ],
        }),
      });

      const bodyText = await response.text();
      if (!response.ok) {
        const error = new Error(`LLM judge API failed ${response.status}: ${bodyText.slice(0, 1000)}`);
        if (response.status < 500 && response.status !== 429) throw error;
        lastError = error;
      } else {
        const body = JSON.parse(bodyText);
        const content = body.choices?.[0]?.message?.content;
        if (!content) throw new Error("LLM judge response did not include message content");
        return content;
      }
    } catch (error) {
      lastError = error;
      if (attempt >= judgeRetries) break;
    } finally {
      clearTimeout(timeout);
    }

    await sleep(500 * 2 ** attempt);
  }
  throw lastError ?? new Error("LLM judge API failed");
}

async function runWithConcurrency(tasks, concurrency) {
  const results = new Array(tasks.length);
  let nextIndex = 0;
  const workerCount = Math.min(concurrency, tasks.length);
  const workers = Array.from({ length: workerCount }, async () => {
    while (nextIndex < tasks.length) {
      const currentIndex = nextIndex;
      nextIndex += 1;
      results[currentIndex] = await tasks[currentIndex]();
    }
  });
  await Promise.all(workers);
  return results;
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function walkTextObjects(value, visit, pathParts = []) {
  visit(value, pathParts);
  if (Array.isArray(value)) {
    value.forEach((child, index) => walkTextObjects(child, visit, [...pathParts, String(index)]));
  } else if (value && typeof value === "object") {
    for (const [key, child] of Object.entries(value)) {
      walkTextObjects(child, visit, [...pathParts, key]);
    }
  }
}

function lessonTextForDuplicateCheck(lesson) {
  const strings = [];
  walkTextObjects(lesson, (node, pathParts) => {
    const last = pathParts[pathParts.length - 1];
    if (["source_ids", "official_question_ids", "related_signs"].includes(last)) return;
    if (typeof node === "string") strings.push(node);
  });
  return strings.join(" ");
}

function applyDuplicateChecks(results) {
  if (results.length < 2) return;
  const vectors = buildTfIdfVectors(results.map((result) => result.text_for_duplicate_check));

  for (let i = 0; i < results.length; i += 1) {
    for (let j = i + 1; j < results.length; j += 1) {
      const similarity = cosine(vectors[i], vectors[j]);
      if (similarity < duplicateThreshold) continue;

      const pair = {
        lesson_a: results[i].lesson_id,
        lesson_b: results[j].lesson_id,
        similarity: Number(similarity.toFixed(4)),
      };
      report.duplicate_pairs.push(pair);
      results[i].issues.push(error("duplicate_lesson", `Too similar to ${results[j].lesson_id}`, pair));
      results[j].issues.push(error("duplicate_lesson", `Too similar to ${results[i].lesson_id}`, pair));
    }
  }
}

function buildTfIdfVectors(texts) {
  const tokenLists = texts.map(tokenize);
  const documentFrequency = new Map();
  for (const tokens of tokenLists) {
    for (const token of new Set(tokens)) {
      documentFrequency.set(token, (documentFrequency.get(token) ?? 0) + 1);
    }
  }

  const totalDocs = texts.length;
  return tokenLists.map((tokens) => {
    const counts = new Map();
    for (const token of tokens) counts.set(token, (counts.get(token) ?? 0) + 1);
    const values = new Map();
    let norm = 0;
    for (const [token, count] of counts.entries()) {
      const idf = Math.log((1 + totalDocs) / (1 + (documentFrequency.get(token) ?? 0))) + 1;
      const value = (1 + Math.log(count)) * idf;
      values.set(token, value);
      norm += value * value;
    }
    return { values, norm: Math.sqrt(norm) || 1 };
  });
}

function tokenize(text) {
  return String(text ?? "")
    .toLowerCase()
    .match(/[א-תa-z0-9"׳״-]{3,}/g)
    ?.filter((token) => !STOPWORDS.has(token)) ?? [];
}

function cosine(a, b) {
  let dot = 0;
  const [small, large] = a.values.size < b.values.size ? [a.values, b.values] : [b.values, a.values];
  for (const [token, value] of small.entries()) {
    dot += value * (large.get(token) ?? 0);
  }
  return dot / (a.norm * b.norm);
}

function sha256(value) {
  return crypto.createHash("sha256").update(value).digest("hex");
}

function truncate(value, maxChars) {
  const text = String(value ?? "").trim();
  if (text.length <= maxChars) return text;
  return `${text.slice(0, maxChars - 20).trim()} ...[truncated]`;
}

function excerpt(value) {
  return truncate(String(value ?? "").replace(/\s+/g, " "), 140);
}

function finalizeAndExit(finalReport, finalCache, exitCode) {
  deleteDuplicateText(finalReport);
  writeJson(reportPath, finalReport);
  writeJson(cachePath, finalCache);
  console.log(
    [
      `Validated ${finalReport.lesson_count} generated lessons`,
      `Accepted: ${finalReport.summary.accepted}`,
      `Rejected: ${finalReport.summary.rejected}`,
      `Errors: ${finalReport.summary.errors}`,
      `Warnings: ${finalReport.summary.warnings}`,
      `Duplicate pairs: ${finalReport.duplicate_pairs.length}`,
      `Report: ${rel(reportPath)}`,
    ].join("\n"),
  );
  process.exit(exitCode);
}

function attachFinalResults(finalReport, results) {
  finalReport.summary.accepted = 0;
  finalReport.summary.rejected = 0;
  finalReport.summary.warnings = 0;
  finalReport.summary.errors = 0;

  for (const result of results) {
    const hasErrors = result.issues.some((issue) => issue.severity === "error");
    result.status = hasErrors ? "rejected" : "accepted";
    if (hasErrors) finalReport.summary.rejected += 1;
    else finalReport.summary.accepted += 1;
    finalReport.summary.errors += result.issues.filter((issue) => issue.severity === "error").length;
    finalReport.summary.warnings += result.warnings.length;
  }

  finalReport.lessons = results;
}

function deleteDuplicateText(finalReport) {
  for (const result of finalReport.lessons) {
    delete result.text_for_duplicate_check;
  }
}
