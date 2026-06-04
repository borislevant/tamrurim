// Stage 7: export validated lesson JSON into publishable MDX and normalized JSON.
//
// Inputs:
//   data/content/generated_lessons/lessons/*.json
//   data/content/generated_lessons/validation/validation_report.json
//   data/content/source_chunks.json
//   data/content/questions.json
//   data/content/lesson_clusters.json
//
// Outputs:
//   data/content/published_lessons/lessons/*.mdx
//   data/content/published_lessons/json/*.json
//   data/content/published_lessons/index.json
//   data/content/published_lessons/source_refs.json
//   data/content/published_lessons/stage7_report.json
//
// Examples:
//   npm run export:lessons:stage7
//   npm run export:lessons:stage7 -- --lesson right-of-way-general
//   npm run export:lessons:stage7:strict
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { withVisualFamily } from "./visual-family.mjs";

const here = path.dirname(fileURLToPath(import.meta.url));
const appRoot = path.resolve(here, "..");
const contentDir = path.join(appRoot, "data", "content");
const generatedRoot = path.join(contentDir, "generated_lessons");
const generatedLessonsDir = path.join(generatedRoot, "lessons");
const validationReportPath = path.join(generatedRoot, "validation", "validation_report.json");
const sourceChunksPath = path.join(contentDir, "source_chunks.json");
const questionsPath = path.join(contentDir, "questions.json");
const lessonClustersPath = path.join(contentDir, "lesson_clusters.json");

const outRoot = path.join(contentDir, "published_lessons");
const mdxDir = path.join(outRoot, "lessons");
const jsonDir = path.join(outRoot, "json");
const indexPath = path.join(outRoot, "index.json");
const sourceRefsPath = path.join(outRoot, "source_refs.json");
const reportPath = path.join(outRoot, "stage7_report.json");

const SUBJECT_ORDER = [
  "רישוי, אחריות ומסמכים",
  "חוקי הדרך והתנהגות בתנועה",
  "תמרורים, רמזורים וסימוני דרך",
  "בטיחות ונהיגה מונעת",
  "הכרת הרכב ותפעול בטוח",
];

const args = parseArgs(process.argv.slice(2));
const requestedLesson = args.get("lesson");
const requireValidation = args.has("require-validation");

const sourceChunks = readJson(sourceChunksPath).chunks;
const questions = readJson(questionsPath).questions;
const lessonClusters = readJson(lessonClustersPath).lessons;
const validationReport = fs.existsSync(validationReportPath)
  ? readJson(validationReportPath)
  : null;

const sourceById = new Map(sourceChunks.map((chunk) => [chunk.chunk_id, chunk]));
const questionById = new Map(questions.map((question) => [question.id, question]));
const clusterById = new Map(lessonClusters.map((lesson) => [lesson.lesson_id, lesson]));
const validationByLesson = new Map(
  (validationReport?.lessons ?? []).map((lesson) => [lesson.lesson_id, lesson]),
);

const lessonFiles = listLessonFiles();
const selectedLessonIds = lessonFiles.map((filePath) => path.basename(filePath, ".json"));
const validationGate = analyzeValidationReport(validationReport, selectedLessonIds);
if (requireValidation && !validationGate.strict_pass) {
  throw new Error(
    [
      "Stage 7 strict validation gate failed.",
      `Report coverage: ${validationGate.covered_lessons}/${lessonFiles.length}.`,
      `Rejected: ${validationGate.rejected_lessons}. Errors: ${validationGate.error_count}.`,
      "Run npm run validate:lessons:stage6 and confirm every lesson is accepted.",
    ].join(" "),
  );
}

fs.mkdirSync(mdxDir, { recursive: true });
fs.mkdirSync(jsonDir, { recursive: true });

const exportedAt = new Date().toISOString();
const exportedLessons = [];
const usedSourceIds = new Set();
const issues = [];

for (const filePath of lessonFiles) {
  const wrapper = readJson(filePath);
  const lessonId = wrapper.lesson_id ?? path.basename(filePath, ".json");
  const cluster = clusterById.get(lessonId) ?? {};
  const lesson = wrapper.lesson;

  try {
    validateLessonWrapper(wrapper, lessonId);
    for (const sourceId of collectSourceIds(lesson)) {
      if (!sourceById.has(sourceId)) {
        throw new Error(`Unknown source_id in lesson content: ${sourceId}`);
      }
      usedSourceIds.add(sourceId);
    }

    const officialQuestions = (lesson.official_question_ids ?? []).map((questionId) => {
      const question = questionById.get(String(questionId));
      if (!question) throw new Error(`Unknown official question id: ${questionId}`);
      return compactOfficialQuestion(question);
    });

    const renderedQuestionSourceIds = officialQuestions
      .map((question) => `official-question-${question.id}`)
      .filter((sourceId) => sourceById.has(sourceId));
    const renderedSourceIds = new Set([
      ...collectSourceIds(lesson),
      ...renderedQuestionSourceIds,
    ]);
    for (const sourceId of renderedSourceIds) usedSourceIds.add(sourceId);

    const sourceRefs = Array.from(renderedSourceIds)
      .filter((sourceId) => sourceById.has(sourceId))
      .sort(compareSourceIds)
      .map((sourceId) => compactSourceRef(sourceById.get(sourceId)));

    const { visualFamily, visualSpec } = withVisualFamily({
      lessonId,
      title: wrapper.title,
      visualSpec: lesson.visual_spec,
    });

    const normalized = {
      version: 1,
      lesson_id: lessonId,
      title: wrapper.title,
      subject: wrapper.subject,
      subject_id: cluster.subject_id ?? null,
      subtopic_id: cluster.subtopic_id ?? null,
      exported_at: exportedAt,
      generated_at: wrapper.generated_at ?? null,
      generation_model: wrapper.model ?? null,
      validation: validationSummaryForLesson(lessonId),
      source_chunk_ids: wrapper.source_chunk_ids ?? [],
      used_source_ids: sourceRefs.map((source) => source.source_id),
      official_question_ids: officialQuestions.map((question) => question.id),
      goal: lesson.goal,
      plain_explanation: lesson.plain_explanation,
      must_remember_rules: lesson.must_remember_rules,
      decision_steps: lesson.decision_steps,
      example_scenario: lesson.example_scenario,
      common_trap: lesson.common_trap,
      related_signs: lesson.related_signs,
      claims: lesson.claims,
      visual_family: visualFamily,
      visual_spec: visualSpec,
      official_questions: officialQuestions,
      source_refs: sourceRefs,
    };

    const mdx = renderLessonMdx(normalized);
    const mdxPath = path.join(mdxDir, `${lessonId}.mdx`);
    const jsonPath = path.join(jsonDir, `${lessonId}.json`);
    fs.writeFileSync(mdxPath, mdx, "utf8");
    writeJson(jsonPath, normalized);

    exportedLessons.push({
      lesson_id: lessonId,
      title: wrapper.title,
      subject: wrapper.subject,
      subject_id: normalized.subject_id,
      subtopic_id: normalized.subtopic_id,
      mdx_path: rel(mdxPath),
      json_path: rel(jsonPath),
      official_question_count: officialQuestions.length,
      source_count: sourceRefs.length,
      visual_type: visualSpec?.type ?? null,
      visual_family: visualFamily,
      validation: normalized.validation,
    });
  } catch (error) {
    issues.push({
      lesson_id: lessonId,
      file: rel(filePath),
      error: String(error?.message ?? error),
    });
  }
}

if (issues.length) {
  const report = buildReport(exportedAt, exportedLessons, usedSourceIds, validationGate, issues);
  writeJson(reportPath, report);
  throw new Error(`Stage 7 failed for ${issues.length} lesson(s). See ${rel(reportPath)}.`);
}

const groupedSubjects = groupLessonsBySubject(exportedLessons);
const visualFamilyCounts = countVisualFamilies(exportedLessons);
const index = {
  version: 1,
  generated_at: exportedAt,
  lesson_count: exportedLessons.length,
  subject_count: groupedSubjects.length,
  validation_gate: validationGate,
  visual_family_counts: visualFamilyCounts,
  visual_family_generated_at: exportedAt,
  output_dirs: {
    mdx: rel(mdxDir),
    json: rel(jsonDir),
  },
  subjects: groupedSubjects,
  lessons: exportedLessons.sort(compareLessonEntries),
};

const sourceRefs = Array.from(usedSourceIds)
  .sort(compareSourceIds)
  .map((sourceId) => compactSourceRef(sourceById.get(sourceId)));
const sourceRefsOut = {
  version: 1,
  generated_at: exportedAt,
  source_count: sourceRefs.length,
  sources: sourceRefs,
};

writeJson(indexPath, index);
writeJson(sourceRefsPath, sourceRefsOut);
writeJson(reportPath, buildReport(exportedAt, exportedLessons, usedSourceIds, validationGate, issues));

console.log(
  [
    `Exported ${exportedLessons.length} lessons`,
    `MDX: ${rel(mdxDir)}`,
    `JSON: ${rel(jsonDir)}`,
    `Index: ${rel(indexPath)}`,
    `Sources: ${rel(sourceRefsPath)}`,
    `Report: ${rel(reportPath)}`,
    `Validation gate: ${validationGate.status}`,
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

function rel(filePath) {
  return path.relative(appRoot, filePath);
}

function listLessonFiles() {
  if (!fs.existsSync(generatedLessonsDir)) {
    throw new Error(`Generated lessons directory does not exist: ${rel(generatedLessonsDir)}`);
  }

  let files = fs
    .readdirSync(generatedLessonsDir)
    .filter((file) => file.endsWith(".json"))
    .map((file) => path.join(generatedLessonsDir, file))
    .sort();

  if (requestedLesson) {
    files = files.filter((file) => path.basename(file, ".json") === requestedLesson);
    if (!files.length) throw new Error(`Unknown generated lesson file: ${requestedLesson}`);
  }

  if (!files.length) throw new Error("No generated lesson JSON files found.");
  return files;
}

function analyzeValidationReport(report, selectedIds) {
  const expectedLessonCount = selectedIds.length;
  const selectedIdSet = new Set(selectedIds);
  if (!report) {
    return {
      status: "missing_report",
      strict_pass: false,
      report_path: rel(validationReportPath),
      covered_lessons: 0,
      expected_lessons: expectedLessonCount,
      rejected_lessons: 0,
      error_count: 0,
      warning_count: 0,
      judge_enabled: false,
    };
  }

  const allLessons = Array.isArray(report.lessons) ? report.lessons : [];
  const coveredLessons = allLessons.filter((lesson) => selectedIdSet.has(lesson.lesson_id));
  const missingLessons = selectedIds.filter(
    (lessonId) => !coveredLessons.some((lesson) => lesson.lesson_id === lessonId),
  );
  const pendingLessons = coveredLessons.filter((lesson) => lesson.status === "pending").length;
  const acceptedLessons = coveredLessons.filter((lesson) => lesson.status === "accepted").length;
  const rejectedLessons = coveredLessons.filter((lesson) => lesson.status === "rejected").length;
  const errorCount = coveredLessons
    .filter((lesson) => lesson.status === "rejected")
    .reduce(
    (sum, lesson) =>
      sum + (lesson.issues ?? []).filter((issue) => issue.severity === "error").length,
    0,
  );
  const warningCount = coveredLessons.reduce(
    (sum, lesson) => sum + (lesson.warnings ?? []).length,
    0,
  );
  const reportLooksComplete = missingLessons.length === 0 && pendingLessons === 0;
  const summaryRejected = reportLooksComplete ? (report.summary?.rejected ?? 0) : 0;
  const summaryErrors = reportLooksComplete ? (report.summary?.errors ?? 0) : 0;
  const completeReportRejectedLessons = reportLooksComplete ? rejectedLessons : 0;
  const completeReportErrorCount = reportLooksComplete ? errorCount : 0;
  const explicitErrors =
    completeReportRejectedLessons + completeReportErrorCount + summaryRejected + summaryErrors;
  const strictPass =
    reportLooksComplete &&
    Boolean(report.judge?.enabled) &&
    acceptedLessons === expectedLessonCount &&
    explicitErrors === 0 &&
    (report.summary?.accepted ?? expectedLessonCount) === expectedLessonCount;

  return {
    status: strictPass
      ? "strict_pass"
      : explicitErrors > 0
        ? "has_rejected_lessons"
        : reportLooksComplete
          ? "no_explicit_rejects"
          : "report_incomplete_or_pending",
    strict_pass: strictPass,
    report_path: rel(validationReportPath),
    generated_at: report.generated_at ?? null,
    covered_lessons: coveredLessons.length,
    expected_lessons: expectedLessonCount,
    accepted_lessons: acceptedLessons,
    pending_lessons: pendingLessons,
    missing_lessons: missingLessons,
    rejected_lessons: completeReportRejectedLessons,
    error_count: completeReportErrorCount,
    partial_report_rejected_lessons: reportLooksComplete ? 0 : rejectedLessons,
    partial_report_error_count: reportLooksComplete ? 0 : errorCount,
    warning_count: warningCount,
    judge_enabled: Boolean(report.judge?.enabled),
    judge_model: report.judge?.model ?? null,
    full_report_summary: {
      lesson_count: allLessons.length,
      accepted: report.summary?.accepted ?? null,
      rejected: report.summary?.rejected ?? null,
      errors: report.summary?.errors ?? null,
      warnings: report.summary?.warnings ?? null,
    },
  };
}

function validateLessonWrapper(wrapper, lessonId) {
  if (!wrapper || typeof wrapper !== "object" || Array.isArray(wrapper)) {
    throw new Error("Lesson wrapper must be a JSON object.");
  }
  if (!wrapper.lesson || typeof wrapper.lesson !== "object" || Array.isArray(wrapper.lesson)) {
    throw new Error("Lesson wrapper is missing lesson object.");
  }
  if (!wrapper.title || !wrapper.subject) {
    throw new Error("Lesson wrapper is missing title or subject.");
  }
  const lesson = wrapper.lesson;
  for (const key of [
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
  ]) {
    if (!(key in lesson)) throw new Error(`Lesson ${lessonId} is missing key: ${key}`);
  }
}

function validationSummaryForLesson(lessonId) {
  const lessonReport = validationByLesson.get(lessonId);
  if (!lessonReport) {
    return {
      status: "not_in_report",
      issues: [],
      warnings: [],
    };
  }
  return {
    status: lessonReport.status ?? "unknown",
    issues: lessonReport.issues ?? [],
    warnings: lessonReport.warnings ?? [],
  };
}

function collectSourceIds(value, sourceIds = new Set()) {
  if (Array.isArray(value)) {
    for (const item of value) collectSourceIds(item, sourceIds);
    return sourceIds;
  }
  if (!value || typeof value !== "object") return sourceIds;

  if (Array.isArray(value.source_ids)) {
    for (const sourceId of value.source_ids) sourceIds.add(String(sourceId));
  }
  for (const child of Object.values(value)) collectSourceIds(child, sourceIds);
  return sourceIds;
}

function compactOfficialQuestion(question) {
  return {
    id: question.id,
    official_id: question.official_id ?? question.id.padStart(4, "0"),
    category: question.category,
    question: question.question,
    answers: question.answers,
    correct_answer: question.correct_answer,
    correct_answer_index: question.correct_answer_index,
    image: question.image ?? null,
    image_id: question.image_id ?? null,
    keywords: question.keywords ?? [],
  };
}

function compactSourceRef(source) {
  return {
    source_id: source.chunk_id,
    parent_source_id: source.source_id ?? null,
    title: cleanText(source.title ?? ""),
    section: source.section ?? null,
    section_title: cleanText(source.section_title ?? ""),
    chapter: cleanText(source.chapter ?? ""),
    url: source.url ?? null,
    source_status: source.source_status ?? null,
    claim_types: source.claim_types ?? [],
    text_excerpt: truncate(cleanText(source.text ?? ""), 420),
  };
}

function renderLessonMdx(lesson) {
  const sourceMap = new Map(lesson.source_refs.map((source) => [source.source_id, source]));
  return [
    renderFrontmatter(lesson),
    "",
    `export const lessonMeta = ${jsonForMdx({
      lesson_id: lesson.lesson_id,
      title: lesson.title,
      subject: lesson.subject,
      subject_id: lesson.subject_id,
      subtopic_id: lesson.subtopic_id,
      official_question_count: lesson.official_questions.length,
      source_count: lesson.source_refs.length,
      visual_type: lesson.visual_spec?.type ?? null,
      visual_family: lesson.visual_family ?? null,
    })};`,
    "",
    `export const visualSpec = ${jsonForMdx(lesson.visual_spec)};`,
    "",
    `export const officialQuestions = ${jsonForMdx(lesson.official_questions)};`,
    "",
    `export const sourceRefs = ${jsonForMdx(lesson.source_refs)};`,
    "",
    `<article dir="rtl">`,
    "",
    `# ${escapeMarkdownText(lesson.title)}`,
    "",
    `**מטרה:** ${escapeMarkdownText(lesson.goal)}`,
    "",
    renderItemsSection("הסבר פשוט", lesson.plain_explanation),
    renderItemsSection("כללים שחייבים לזכור", lesson.must_remember_rules),
    renderItemsSection("צעדי החלטה", lesson.decision_steps, { ordered: true }),
    renderTextObjectSection("תרחיש לדוגמה", lesson.example_scenario),
    renderTextObjectSection("מלכודת נפוצה", lesson.common_trap),
    renderRelatedSigns(lesson.related_signs),
    renderVisualSpecSummary(lesson.visual_spec),
    renderOfficialQuestions(lesson.official_questions),
    renderClaims(lesson.claims),
    renderSourceReferences(lesson.source_refs, sourceMap),
    "",
    `</article>`,
    "",
  ].join("\n");
}

function renderFrontmatter(lesson) {
  const fields = {
    lesson_id: lesson.lesson_id,
    title: lesson.title,
    subject: lesson.subject,
    subject_id: lesson.subject_id,
    subtopic_id: lesson.subtopic_id,
    generated_at: lesson.generated_at,
    exported_at: lesson.exported_at,
    official_question_count: lesson.official_questions.length,
    source_count: lesson.source_refs.length,
    visual_type: lesson.visual_spec?.type ?? null,
    visual_family: lesson.visual_family ?? null,
  };
  return [
    "---",
    ...Object.entries(fields).map(([key, value]) => `${key}: ${yamlValue(value)}`),
    "---",
  ].join("\n");
}

function renderItemsSection(title, items, options = {}) {
  if (!Array.isArray(items) || !items.length) return "";
  const lines = [`## ${title}`, ""];
  items.forEach((item, index) => {
    const marker = options.ordered ? `${index + 1}.` : "-";
    lines.push(`${marker} ${renderTextWithSources(item)}`);
  });
  lines.push("");
  return lines.join("\n");
}

function renderTextObjectSection(title, item) {
  if (!item?.text) return "";
  return [`## ${title}`, "", renderTextWithSources(item), ""].join("\n");
}

function renderRelatedSigns(signs) {
  if (!Array.isArray(signs) || !signs.length) return "";
  return [
    "## תמרורים קשורים",
    "",
    ...signs.map(
      (sign) =>
        `- **${escapeMarkdownText(sign.sign_id)}** - ${escapeMarkdownText(sign.name)} ${renderCitations(sign.source_ids)}`,
    ),
    "",
  ].join("\n");
}

function renderVisualSpecSummary(visualSpec) {
  if (!visualSpec || typeof visualSpec !== "object") return "";
  const lines = [
    "## המחשה אינטראקטיבית",
    "",
    `- סוג: \`${escapeMarkdownText(visualSpec.type ?? "unknown")}\``,
    `- משפחה: \`${escapeMarkdownText(visualSpec.visual_family ?? "generic_sequence")}\``,
    `- תרחיש: ${escapeMarkdownText(visualSpec.scenario ?? "")}`,
    `- משימה: ${escapeMarkdownText(visualSpec.task ?? "")}`,
    "",
    "```json",
    JSON.stringify(visualSpec, null, 2),
    "```",
    "",
  ];
  return lines.join("\n");
}

function renderOfficialQuestions(questionsForLesson) {
  if (!Array.isArray(questionsForLesson) || !questionsForLesson.length) return "";
  const lines = ["## שאלות רשמיות לתרגול", ""];
  for (const question of questionsForLesson) {
    lines.push(`### שאלה ${escapeMarkdownText(question.official_id ?? question.id)}`);
    lines.push("");
    if (question.image) {
      lines.push(`![תמונה לשאלה ${escapeMarkdownText(question.id)}](${question.image})`);
      lines.push("");
    }
    lines.push(`${escapeMarkdownText(question.question)} ${renderCitations([`official-question-${question.id}`])}`);
    lines.push("");
    question.answers.forEach((answer, index) => {
      lines.push(`${index + 1}. ${escapeMarkdownText(answer)}`);
    });
    lines.push("");
    lines.push("<details>");
    lines.push("<summary>תשובה נכונה</summary>");
    lines.push("");
    lines.push(escapeMarkdownText(question.correct_answer));
    lines.push("");
    lines.push("</details>");
    lines.push("");
  }
  return lines.join("\n");
}

function renderClaims(claims) {
  if (!Array.isArray(claims) || !claims.length) return "";
  return [
    "## טענות מקור",
    "",
    ...claims.map(
      (claim) =>
        `- ${escapeMarkdownText(claim.text)} ${renderCitations(claim.source_ids)} _${escapeMarkdownText(claim.type ?? "claim")}_`,
    ),
    "",
  ].join("\n");
}

function renderSourceReferences(sourceRefs) {
  if (!Array.isArray(sourceRefs) || !sourceRefs.length) return "";
  const lines = ["## מקורות", ""];
  for (const source of sourceRefs) {
    const title = [source.title, source.section ? `סעיף ${source.section}` : null]
      .filter(Boolean)
      .join(" - ");
    const urlPart = source.url ? ` [קישור](${source.url})` : "";
    lines.push(
      `- <a id="source-${slugify(source.source_id)}"></a>\`${source.source_id}\` - ${escapeMarkdownText(title)}${urlPart}`,
    );
    if (source.text_excerpt) lines.push(`  ${escapeMarkdownText(source.text_excerpt)}`);
  }
  lines.push("");
  return lines.join("\n");
}

function renderTextWithSources(item) {
  return `${escapeMarkdownText(item.text ?? "")} ${renderCitations(item.source_ids)}`.trim();
}

function renderCitations(sourceIds) {
  if (!Array.isArray(sourceIds) || !sourceIds.length) return "";
  return sourceIds.map((sourceId) => `[\`${sourceId}\`](#source-${slugify(sourceId)})`).join(" ");
}

function countVisualFamilies(lessons) {
  return lessons.reduce((counts, lesson) => {
    const family = lesson.visual_family ?? "generic_sequence";
    counts[family] = (counts[family] ?? 0) + 1;
    return counts;
  }, {});
}

function jsonForMdx(value) {
  return JSON.stringify(value, null, 2);
}

function groupLessonsBySubject(lessons) {
  const bySubject = new Map();
  for (const subject of SUBJECT_ORDER) bySubject.set(subject, []);
  for (const lesson of lessons.sort(compareLessonEntries)) {
    if (!bySubject.has(lesson.subject)) bySubject.set(lesson.subject, []);
    bySubject.get(lesson.subject).push(lesson);
  }

  return Array.from(bySubject.entries())
    .filter(([, subjectLessons]) => subjectLessons.length > 0)
    .map(([subject, subjectLessons]) => ({
      subject,
      lesson_count: subjectLessons.length,
      lessons: subjectLessons,
    }));
}

function buildReport(exportedAt, lessons, usedSourceIds, validationGate, reportIssues) {
  return {
    version: 1,
    generated_at: exportedAt,
    status: reportIssues.length ? "failed" : "ok",
    lesson_count: lessons.length,
    source_count: usedSourceIds.size,
    validation_gate: validationGate,
    outputs: {
      index: rel(indexPath),
      source_refs: rel(sourceRefsPath),
      mdx_dir: rel(mdxDir),
      json_dir: rel(jsonDir),
    },
    issues: reportIssues,
  };
}

function compareLessonEntries(a, b) {
  const subjectDiff = subjectIndex(a.subject) - subjectIndex(b.subject);
  if (subjectDiff !== 0) return subjectDiff;
  const clusterA = clusterById.get(a.lesson_id);
  const clusterB = clusterById.get(b.lesson_id);
  const countDiff = (clusterB?.question_ids?.length ?? 0) - (clusterA?.question_ids?.length ?? 0);
  if (countDiff !== 0) return countDiff;
  return String(a.title).localeCompare(String(b.title), "he");
}

function compareSourceIds(a, b) {
  return String(a).localeCompare(String(b), "en", { numeric: true });
}

function subjectIndex(subject) {
  const index = SUBJECT_ORDER.indexOf(subject);
  return index === -1 ? SUBJECT_ORDER.length : index;
}

function yamlValue(value) {
  if (value === null || value === undefined) return "null";
  if (typeof value === "number" || typeof value === "boolean") return String(value);
  return JSON.stringify(String(value));
}

function cleanText(text) {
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

function truncate(text, maxChars) {
  const normalized = cleanText(text);
  if (normalized.length <= maxChars) return normalized;
  return `${normalized.slice(0, maxChars - 16).trim()} ...`;
}

function escapeMarkdownText(value) {
  return cleanText(value).replace(/\|/g, "\\|");
}

function slugify(value) {
  return String(value)
    .toLowerCase()
    .replace(/[^a-z0-9א-ת_-]+/gi, "-")
    .replace(/^-+|-+$/g, "");
}
