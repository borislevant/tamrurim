// Stage 9 utility: normalize generated visual_spec.type values into a stable
// product-facing visual_family.
//
// Inputs:
//   data/content/published_lessons/json/*.json
//   data/content/published_lessons/index.json
//
// Outputs:
//   Adds visual_family to each published lesson JSON and index lesson entry.
//   Adds visual_spec.visual_family for renderer compatibility.
//   Writes data/content/published_lessons/visual_family_report.json.
//
// Examples:
//   npm run normalize:visuals:stage9
//   npm run normalize:visuals:stage9 -- --check
//   npm run normalize:visuals:stage9 -- --lesson right-of-way-general
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { CANONICAL_VISUAL_FAMILIES, getVisualFamily, withVisualFamily } from "./visual-family.mjs";

const here = path.dirname(fileURLToPath(import.meta.url));
const appRoot = path.resolve(here, "..");
const outRoot = path.join(appRoot, "data", "content", "published_lessons");
const jsonDir = path.join(outRoot, "json");
const indexPath = path.join(outRoot, "index.json");
const reportPath = path.join(outRoot, "visual_family_report.json");

const args = parseArgs(process.argv.slice(2));
const requestedLesson = args.get("lesson");
const checkOnly = args.has("check");

if (!fs.existsSync(jsonDir)) {
  throw new Error(`Published lesson JSON directory does not exist: ${rel(jsonDir)}`);
}
if (!fs.existsSync(indexPath)) {
  throw new Error(`Published lesson index does not exist: ${rel(indexPath)}`);
}

const generatedAt = new Date().toISOString();
const lessonFiles = listLessonFiles();
const reportLessons = [];
const familyCounts = Object.fromEntries(CANONICAL_VISUAL_FAMILIES.map((family) => [family, 0]));
const typeMappings = {};
let changedCount = 0;

for (const filePath of lessonFiles) {
  const lesson = readJson(filePath);
  const before = JSON.stringify({
    visual_family: lesson.visual_family ?? null,
    visual_spec_visual_family: lesson.visual_spec?.visual_family ?? null,
  });
  const { visualFamily, visualSpec } = withVisualFamily({
    lessonId: lesson.lesson_id ?? path.basename(filePath, ".json"),
    title: lesson.title ?? "",
    visualSpec: lesson.visual_spec ?? {},
  });

  lesson.visual_family = visualFamily;
  lesson.visual_spec = visualSpec;

  const after = JSON.stringify({
    visual_family: lesson.visual_family ?? null,
    visual_spec_visual_family: lesson.visual_spec?.visual_family ?? null,
  });
  const changed = before !== after;
  if (changed) changedCount += 1;
  if (!checkOnly && changed) writeJson(filePath, lesson);

  const rawType = lesson.visual_spec?.type ?? "missing";
  familyCounts[visualFamily] = (familyCounts[visualFamily] ?? 0) + 1;
  typeMappings[rawType] ??= {};
  typeMappings[rawType][visualFamily] = (typeMappings[rawType][visualFamily] ?? 0) + 1;
  reportLessons.push({
    lesson_id: lesson.lesson_id,
    title: lesson.title,
    raw_type: rawType,
    visual_family: visualFamily,
    changed,
    json_path: rel(filePath),
  });
}

const index = readJson(indexPath);
const familyByLessonId = new Map(
  reportLessons.map((lesson) => [lesson.lesson_id, lesson.visual_family]),
);
const updateIndexLesson = (lesson) => {
  const visualFamily = familyByLessonId.get(lesson.lesson_id);
  if (!visualFamily) return lesson;
  return {
    ...lesson,
    visual_family: visualFamily,
  };
};
index.lessons = (index.lessons ?? []).map(updateIndexLesson);
index.subjects = (index.subjects ?? []).map((subject) => ({
  ...subject,
  lessons: (subject.lessons ?? []).map(updateIndexLesson),
}));
index.visual_family_counts = familyCounts;
index.visual_family_generated_at = generatedAt;

if (!checkOnly) writeJson(indexPath, index);

const report = {
  version: 1,
  generated_at: generatedAt,
  mode: checkOnly ? "check" : "write",
  lesson_count: reportLessons.length,
  changed_count: changedCount,
  families: CANONICAL_VISUAL_FAMILIES,
  family_counts: familyCounts,
  type_mappings: typeMappings,
  lessons: reportLessons.sort((a, b) => a.lesson_id.localeCompare(b.lesson_id)),
};

if (!checkOnly) writeJson(reportPath, report);

console.log(
  [
    checkOnly ? "Checked visual families" : "Normalized visual families",
    `Lessons: ${reportLessons.length}`,
    `Changed: ${changedCount}`,
    `Families: ${JSON.stringify(familyCounts)}`,
    checkOnly ? "" : `Report: ${rel(reportPath)}`,
  ]
    .filter(Boolean)
    .join("\n"),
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

function listLessonFiles() {
  let files = fs
    .readdirSync(jsonDir)
    .filter((file) => file.endsWith(".json"))
    .map((file) => path.join(jsonDir, file))
    .sort();

  if (requestedLesson) {
    files = files.filter((file) => path.basename(file, ".json") === requestedLesson);
    if (!files.length) throw new Error(`Unknown published lesson JSON: ${requestedLesson}`);
  }

  return files;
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
