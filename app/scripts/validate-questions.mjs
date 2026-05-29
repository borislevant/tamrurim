// Build-time guard (runs in `prebuild`): fails the build if the theory-question
// dataset is inconsistent — every question must have exactly 4 options, a valid
// correctIndex, and (if it has a local image) that image must exist on disk.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const appRoot = path.resolve(here, "..");

const dataPath = path.join(appRoot, "data", "questions.v1.json");
if (!fs.existsSync(dataPath)) {
  console.error(
    `✗ ${path.relative(appRoot, dataPath)} is missing. Run: npm run migrate:questions`,
  );
  process.exit(1);
}

const data = JSON.parse(fs.readFileSync(dataPath, "utf8"));
const errors = [];

for (const q of data.questions) {
  if (!Array.isArray(q.options) || q.options.length !== 4) {
    errors.push(`${q.id}: expected 4 options, got ${q.options?.length}`);
  }
  if (
    typeof q.correctIndex !== "number" ||
    q.correctIndex < 0 ||
    q.correctIndex > 3
  ) {
    errors.push(`${q.id}: invalid correctIndex ${q.correctIndex}`);
  }
  if (q.image) {
    const imgPath = path.join(appRoot, "public", q.image.replace(/^\//, ""));
    if (!fs.existsSync(imgPath)) {
      errors.push(`${q.id}: image not found at public${q.image}`);
    }
  }
}

if (errors.length) {
  console.error(`✗ Question validation failed (${errors.length}):`);
  for (const e of errors.slice(0, 20)) console.error(`  - ${e}`);
  if (errors.length > 20) console.error(`  ... and ${errors.length - 20} more`);
  process.exit(1);
}

const withImg = data.questions.filter((q) => q.image).length;
console.log(
  `✓ Validated ${data.questions.length} questions (${withImg} with images OK)`,
);
