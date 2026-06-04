// Stage 5: generate strict JSON lessons from retrieved source chunks.
//
// Default behavior calls an OpenAI-compatible Chat Completions API.
// Use --dry-run to write the per-lesson inputs/prompts without making API calls.
//
// Required for non-dry-run:
//   OPENAI_API_KEY=...
//
// Optional:
//   OPENAI_MODEL=gpt-5.4
//   OPENAI_BASE_URL=https://api.openai.com/v1
//
// Examples:
//   npm run generate:lessons:stage5:dry
//   npm run generate:lessons:stage5 -- --lesson right-of-way-general
//   npm run generate:lessons:stage5 -- --lesson right-of-way-general --reuse-raw --force
//   npm run generate:lessons:stage5 -- --limit 3 --force
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { loadEnvFiles, requireOpenAiApiKey } from "./load-env.mjs";

const here = path.dirname(fileURLToPath(import.meta.url));
const appRoot = path.resolve(here, "..");
loadEnvFiles([path.resolve(appRoot, "..", ".env"), path.join(appRoot, ".env")]);
const contentDir = path.join(appRoot, "data", "content");

const retrievalPath = path.join(contentDir, "lesson_source_retrieval.json");
const sourceChunksPath = path.join(contentDir, "source_chunks.json");
const questionsPath = path.join(contentDir, "questions.json");
const lessonsPath = path.join(contentDir, "lesson_clusters.json");

const outRoot = path.join(contentDir, "generated_lessons");
const inputsDir = path.join(outRoot, "inputs");
const promptsDir = path.join(outRoot, "prompts");
const lessonsDir = path.join(outRoot, "lessons");
const rawDir = path.join(outRoot, "raw");
const errorsDir = path.join(outRoot, "errors");
const manifestPath = path.join(outRoot, "manifest.json");
const planPath = path.join(contentDir, "lesson_generation_plan.json");

const REQUIRED_TOP_LEVEL_KEYS = [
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

const DEFAULT_MODEL = "gpt-5.4";
const DEFAULT_BASE_URL = "https://api.openai.com/v1";

const args = parseArgs(process.argv.slice(2));
const dryRun = args.has("dry-run");
const force = args.has("force");
const reuseRaw = args.has("reuse-raw");
const continueOnError = args.has("continue-on-error") || args.has("continue");
const requestedLesson = args.get("lesson");
const limit = args.has("limit") ? Number(args.get("limit")) : null;
const maxChunkChars = args.has("max-chunk-chars")
  ? Number(args.get("max-chunk-chars"))
  : 1800;
const maxOutputTokens = args.has("max-output-tokens")
  ? Number(args.get("max-output-tokens"))
  : 12000;
const temperature = args.has("temperature") ? Number(args.get("temperature")) : 0.2;
const model = args.get("model") ?? process.env.OPENAI_MODEL ?? DEFAULT_MODEL;
const baseUrl = (args.get("base-url") ?? process.env.OPENAI_BASE_URL ?? DEFAULT_BASE_URL).replace(
  /\/$/,
  "",
);

const retrievalFile = readJson(retrievalPath);
const sourceChunksFile = readJson(sourceChunksPath);
const questionsFile = readJson(questionsPath);
const lessonClustersFile = readJson(lessonsPath);

const chunksById = new Map(sourceChunksFile.chunks.map((chunk) => [chunk.chunk_id, chunk]));
const questionsById = new Map(
  questionsFile.questions.map((question) => [question.id, question]),
);
const clustersById = new Map(
  lessonClustersFile.lessons.map((lesson) => [lesson.lesson_id, lesson]),
);

const selectedLessons = selectLessons(retrievalFile.lessons);
if (!dryRun && !reuseRaw) requireOpenAiApiKey();

fs.mkdirSync(inputsDir, { recursive: true });
fs.mkdirSync(promptsDir, { recursive: true });
fs.mkdirSync(lessonsDir, { recursive: true });
fs.mkdirSync(rawDir, { recursive: true });
fs.mkdirSync(errorsDir, { recursive: true });

const plan = {
  version: 1,
  generated_at: new Date().toISOString(),
  dry_run: dryRun,
  model,
  input_files: {
    retrieval: "data/content/lesson_source_retrieval.json",
    source_chunks: "data/content/source_chunks.json",
    questions: "data/content/questions.json",
    lesson_clusters: "data/content/lesson_clusters.json",
  },
  output_dirs: {
    inputs: "data/content/generated_lessons/inputs",
    prompts: "data/content/generated_lessons/prompts",
    lessons: "data/content/generated_lessons/lessons",
  },
  lesson_count: selectedLessons.length,
  lessons: selectedLessons.map((lesson) => ({
    lesson_id: lesson.lesson_id,
    title: lesson.title,
    subject: lesson.subject,
    question_count: lesson.questions.length,
    source_chunks: lesson.source_chunks,
  })),
};
writeJson(planPath, plan);

const manifest = {
  version: 1,
  generated_at: new Date().toISOString(),
  dry_run: dryRun,
  model,
  base_url: dryRun ? null : baseUrl,
  requested_lesson: requestedLesson ?? null,
  limit,
  max_chunk_chars: maxChunkChars,
  max_output_tokens: maxOutputTokens,
  temperature,
  reuse_raw: reuseRaw,
  lesson_count: selectedLessons.length,
  results: [],
};

for (const lesson of selectedLessons) {
  const outputPath = path.join(lessonsDir, `${lesson.lesson_id}.json`);
  const rawPath = path.join(rawDir, `${lesson.lesson_id}.txt`);
  const errorPath = path.join(errorsDir, `${lesson.lesson_id}.json`);

  try {
    if (!force && fs.existsSync(outputPath) && !dryRun) {
      clearErrorFile(errorPath);
      manifest.results.push(resultFor(lesson, "skipped_existing", outputPath));
      continue;
    }

    const input = buildLessonInput(lesson);
    const prompt = buildPrompt(input);
    const inputPath = path.join(inputsDir, `${lesson.lesson_id}.json`);
    const promptPath = path.join(promptsDir, `${lesson.lesson_id}.txt`);

    writeJson(inputPath, input);
    fs.writeFileSync(promptPath, prompt, "utf8");

    if (dryRun) {
      manifest.results.push({
        ...resultFor(lesson, "dry_run", null),
        input_path: rel(inputPath),
        prompt_path: rel(promptPath),
      });
      continue;
    }

    let raw;
    let completion = null;
    if (reuseRaw) {
      if (!fs.existsSync(rawPath)) {
        throw new Error(`--reuse-raw was set, but no raw response exists at ${rel(rawPath)}`);
      }
      raw = fs.readFileSync(rawPath, "utf8");
    } else {
      completion = await callOpenAiChatCompletion(prompt);
      raw = completion.content;
      fs.writeFileSync(rawPath, raw, "utf8");
    }

    if (completion?.finish_reason && completion.finish_reason !== "stop") {
      const finishError = new Error(
        [
          `LLM response ended with finish_reason="${completion.finish_reason}".`,
          `The saved raw response is probably incomplete and was not parsed.`,
          `Raw response: ${rel(rawPath)}.`,
          `Try rerunning with --force --max-output-tokens 20000 if the model supports it.`,
        ].join(" "),
      );
      finishError.raw_path = rel(rawPath);
      finishError.finish_reason = completion.finish_reason;
      throw finishError;
    }

    const lessonJson = parseJsonObject(raw);
    const citationRepair = repairGeneratedSourceIds(lessonJson, input);
    validateGeneratedLesson(lessonJson, input);

    const output = {
      lesson_id: lesson.lesson_id,
      title: lesson.title,
      subject: lesson.subject,
      generated_at: new Date().toISOString(),
      model,
      source_chunk_ids: input.source_chunks.map((chunk) => chunk.chunk_id),
      official_question_ids: input.official_questions.map((question) => question.id),
      citation_repair: citationRepair,
      lesson: lessonJson,
    };

    writeJson(outputPath, output);
    clearErrorFile(errorPath);
    manifest.results.push({
      ...resultFor(lesson, "generated", outputPath),
      input_path: rel(inputPath),
      prompt_path: rel(promptPath),
      raw_path: rel(rawPath),
    });
  } catch (error) {
    const errorRecord = {
      lesson_id: lesson.lesson_id,
      title: lesson.title,
      error: String(error?.message ?? error),
      stack: error?.stack ?? null,
      raw_path: error?.raw_path ?? null,
      finish_reason: error?.finish_reason ?? null,
    };
    writeJson(errorPath, errorRecord);
    manifest.results.push({
      ...resultFor(lesson, "error", null),
      error_path: rel(errorPath),
      error: errorRecord.error,
      raw_path: errorRecord.raw_path,
    });
    if (!continueOnError) {
      writeJson(manifestPath, manifest);
      throw error;
    }
  }
}

writeJson(manifestPath, manifest);

const counts = manifest.results.reduce((acc, result) => {
  acc[result.status] = (acc[result.status] ?? 0) + 1;
  return acc;
}, {});

console.log(
  [
    `Prepared ${selectedLessons.length} lesson generation jobs`,
    `Wrote plan to ${rel(planPath)}`,
    `Wrote manifest to ${rel(manifestPath)}`,
    `Statuses: ${JSON.stringify(counts)}`,
  ].join("\n"),
);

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

function clearErrorFile(filePath) {
  if (fs.existsSync(filePath)) fs.unlinkSync(filePath);
}

function rel(filePath) {
  if (!filePath) return null;
  return path.relative(appRoot, filePath);
}

function selectLessons(lessons) {
  let selected = lessons;
  if (requestedLesson) {
    selected = selected.filter((lesson) => lesson.lesson_id === requestedLesson);
    if (!selected.length) throw new Error(`Unknown lesson_id: ${requestedLesson}`);
  }
  if (Number.isFinite(limit) && limit > 0) selected = selected.slice(0, limit);
  return selected;
}

function resultFor(lesson, status, outputPath) {
  return {
    lesson_id: lesson.lesson_id,
    title: lesson.title,
    subject: lesson.subject,
    status,
    output_path: rel(outputPath),
  };
}

function truncateText(text, maxChars) {
  const normalized = String(text ?? "").trim();
  if (normalized.length <= maxChars) return normalized;
  return `${normalized.slice(0, maxChars - 20).trim()} ...[truncated]`;
}

function compactSourceChunk(chunkId) {
  const chunk = chunksById.get(chunkId);
  if (!chunk) throw new Error(`Missing source chunk: ${chunkId}`);
  return {
    chunk_id: chunk.chunk_id,
    source_id: chunk.source_id,
    title: chunk.title,
    section: chunk.section ?? null,
    section_title: cleanHtmlEntities(chunk.section_title ?? ""),
    chapter: cleanHtmlEntities(chunk.chapter ?? ""),
    url: chunk.url ?? null,
    source_status: chunk.source_status ?? null,
    claim_types: chunk.claim_types ?? [],
    text: truncateText(cleanHtmlEntities(chunk.text), maxChunkChars),
  };
}

function compactQuestion(questionId) {
  const question = questionsById.get(questionId);
  if (!question) throw new Error(`Missing official question: ${questionId}`);
  return {
    id: question.id,
    official_id: question.official_id,
    category: question.category,
    question: question.question,
    answers: question.answers,
    correct_answer: question.correct_answer,
    image_id: question.image_id,
    keywords: question.keywords,
  };
}

function buildLessonInput(lesson) {
  const cluster = clustersById.get(lesson.lesson_id);
  const source_chunks = lesson.source_chunks.map(compactSourceChunk);
  return {
    lesson_id: lesson.lesson_id,
    lesson_title: lesson.title,
    subject: lesson.subject,
    subject_id: cluster?.subject_id ?? null,
    subtopic_id: cluster?.subtopic_id ?? null,
    source_chunk_ids: lesson.source_chunks,
    citation_source_ids: source_chunks.map((chunk) => chunk.chunk_id),
    source_chunks,
    official_question_ids: lesson.questions,
    official_questions: lesson.questions.map(compactQuestion),
    generation_contract: {
      language: "he",
      license_class: "B",
      output_format: "strict_json",
      citation_rule:
        "Every legal, numeric, safety, or obligation claim must include source_ids from citation_source_ids.",
    },
  };
}

function cleanHtmlEntities(text) {
  return String(text ?? "")
    .replace(/&#32;/g, " ")
    .replace(/&quot;/g, '"')
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/\s+/g, " ")
    .trim();
}

function buildPrompt(input) {
  return `You are generating a Hebrew driving-theory lesson for Israeli license class B learners.

Topic: "${input.lesson_title}"
Subject: "${input.subject}"

Use ONLY the provided source chunks.
Use the provided official questions to decide what the student must understand.

Output valid JSON only. Do not wrap it in markdown. Do not add commentary.

The JSON object must include:
- goal
- plain_explanation
- must_remember_rules
- decision_steps
- example_scenario
- common_trap
- related_signs
- official_question_ids
- claims
- visual_spec

Rules:
- Keep the lesson compact: 2-4 plain_explanation items, 3-6 must_remember_rules, 3-7 decision_steps, and 5-12 claims.
- Every legal, numeric, safety, or obligation claim must include source_ids.
- source_ids must be exact chunk_id values from citation_source_ids.
- Allowed citation_source_ids: ${JSON.stringify(input.citation_source_ids)}
- Do not use official question IDs as source_ids.
- Never write source_ids like official-question-{question-id} unless that exact string appears in citation_source_ids.
- Do not use the source_id field as a citation; cite chunk_id only.
- If a claim cannot be supported by the sources, omit it or mark it as needs_source.
- Prefer clear, plain Hebrew for learners.
- Do not invent laws, sign IDs, numbers, exceptions, penalties, or procedures.
- Use official questions as assessment evidence, but do not treat answer choices as legal authority unless supported by a legal/sign source chunk.
- related_signs should use official sign IDs when supported by sign chunks; otherwise use an empty array.
- visual_spec should describe a deterministic SVG/Canvas visual or interaction, not a raster image prompt.

Expected JSON shape:
{
  "goal": "string",
  "plain_explanation": [
    { "text": "string", "source_ids": ["one of citation_source_ids"] }
  ],
  "must_remember_rules": [
    { "text": "string", "source_ids": ["one of citation_source_ids"] }
  ],
  "decision_steps": [
    { "text": "string", "source_ids": ["one of citation_source_ids"] }
  ],
  "example_scenario": {
    "text": "string",
    "source_ids": ["one of citation_source_ids"]
  },
  "common_trap": {
    "text": "string",
    "source_ids": ["one of citation_source_ids"]
  },
  "related_signs": [
    { "sign_id": "string", "name": "string", "source_ids": ["one of citation_source_ids"] }
  ],
  "official_question_ids": ["question-id"],
  "claims": [
    {
      "text": "string",
      "type": "legal | numeric | safety | obligation | exam_pattern | explanatory",
      "source_ids": ["one of citation_source_ids"],
      "needs_source": false
    }
  ],
  "visual_spec": {
    "type": "string",
    "scenario": "string",
    "task": "string",
    "objects": [],
    "animation_steps": []
  }
}

Source chunks:
${JSON.stringify(input.source_chunks, null, 2)}

Official questions:
${JSON.stringify(input.official_questions, null, 2)}
`;
}

async function callOpenAiChatCompletion(prompt) {
  const apiKey = requireOpenAiApiKey();

  const response = await fetch(`${baseUrl}/chat/completions`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model,
      temperature,
      max_completion_tokens: maxOutputTokens,
      response_format: { type: "json_object" },
      messages: [
        {
          role: "system",
          content:
            "You are a careful, source-bounded curriculum generator. Return only valid JSON.",
        },
        { role: "user", content: prompt },
      ],
    }),
  });

  const bodyText = await response.text();
  if (!response.ok) {
    throw new Error(`LLM API failed ${response.status}: ${bodyText.slice(0, 1000)}`);
  }

  const body = JSON.parse(bodyText);
  const choice = body.choices?.[0];
  const content = choice?.message?.content;
  if (!content) throw new Error(`LLM response did not include message content`);
  return {
    content,
    finish_reason: choice?.finish_reason ?? null,
    usage: body.usage ?? null,
  };
}

function parseJsonObject(raw) {
  const trimmed = raw.trim();
  const fenceMatch = /^```(?:json)?\s*([\s\S]*?)\s*```$/i.exec(trimmed);
  const jsonText = fenceMatch ? fenceMatch[1] : trimmed;
  try {
    return JSON.parse(jsonText);
  } catch (error) {
    throw new Error(
      [
        `Generated lesson was not valid JSON: ${error.message}.`,
        `If the raw file ends mid-string or mid-object, rerun with a larger budget, e.g. --force --max-output-tokens 20000.`,
      ].join(" "),
    );
  }
}

function repairGeneratedSourceIds(value, input) {
  const validSourceIds = new Set(input.source_chunks.map((chunk) => chunk.chunk_id));
  const validQuestionIds = new Set(input.official_questions.map((question) => question.id));
  const removed = [];

  walk(value, (node, pathParts) => {
    if (!node || typeof node !== "object" || Array.isArray(node)) return;
    if (!Array.isArray(node.source_ids)) return;

    const sourceIds = node.source_ids.map(String);
    const hasAllowedCitation = sourceIds.some((sourceId) => validSourceIds.has(sourceId));
    if (!hasAllowedCitation) return;

    const nextSourceIds = [];
    const removedFromNode = [];
    for (const sourceId of sourceIds) {
      const match = /^official-question-(.+)$/.exec(sourceId);
      if (!validSourceIds.has(sourceId) && match && validQuestionIds.has(match[1])) {
        removedFromNode.push(sourceId);
      } else {
        nextSourceIds.push(sourceId);
      }
    }

    if (!removedFromNode.length) return;
    node.source_ids = uniquePreserveOrder(nextSourceIds);
    removed.push({
      path: pathParts.join("."),
      removed_source_ids: removedFromNode,
      kept_source_ids: node.source_ids,
    });
  });

  return {
    repaired: removed.length > 0,
    removed_count: removed.reduce((sum, item) => sum + item.removed_source_ids.length, 0),
    removals: removed,
  };
}

function validateGeneratedLesson(value, input) {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    throw new Error("Generated lesson is not a JSON object");
  }

  for (const key of REQUIRED_TOP_LEVEL_KEYS) {
    if (!(key in value)) throw new Error(`Generated lesson is missing key: ${key}`);
  }

  const validSourceIds = new Set(input.source_chunks.map((chunk) => chunk.chunk_id));
  const validQuestionIds = new Set(input.official_questions.map((question) => question.id));

  if (!Array.isArray(value.official_question_ids)) {
    throw new Error("official_question_ids must be an array");
  }
  for (const questionId of value.official_question_ids) {
    if (!validQuestionIds.has(String(questionId))) {
      throw new Error(`official_question_ids contains unknown id: ${questionId}`);
    }
  }

  const sourceIdErrors = [];
  walk(value, (node, pathParts) => {
    if (!node || typeof node !== "object" || Array.isArray(node)) return;
    if (!("source_ids" in node)) return;
    if (!Array.isArray(node.source_ids)) {
      sourceIdErrors.push(`${pathParts.join(".")}.source_ids is not an array`);
      return;
    }
    for (const sourceId of node.source_ids) {
      if (!validSourceIds.has(sourceId)) {
        sourceIdErrors.push(`${pathParts.join(".")}: unknown source_id ${sourceId}`);
      }
    }
  });

  if (sourceIdErrors.length) {
    throw new Error(`Invalid source_ids:\n${sourceIdErrors.slice(0, 10).join("\n")}`);
  }
}

function uniquePreserveOrder(items) {
  const seen = new Set();
  return items.filter((item) => {
    if (seen.has(item)) return false;
    seen.add(item);
    return true;
  });
}

function walk(value, visit, pathParts = []) {
  visit(value, pathParts);
  if (Array.isArray(value)) {
    value.forEach((item, index) => walk(item, visit, [...pathParts, String(index)]));
  } else if (value && typeof value === "object") {
    for (const [key, child] of Object.entries(value)) {
      walk(child, visit, [...pathParts, key]);
    }
  }
}
