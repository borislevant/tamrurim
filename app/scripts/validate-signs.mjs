// Build-time guard (runs in `prebuild`): fails the build if the sign dataset is
// inconsistent — every image path must exist on disk and every `similarTo` id
// must resolve to a known sign. This is what keeps the "0 תמרורים" bug from returning.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const appRoot = path.resolve(here, "..");

const dataPath = path.join(appRoot, "data", "signs.v1.json");
if (!fs.existsSync(dataPath)) {
  console.error(
    `✗ ${path.relative(appRoot, dataPath)} is missing. Run: npm run migrate`,
  );
  process.exit(1);
}

const data = JSON.parse(fs.readFileSync(dataPath, "utf8"));
const ids = new Set(data.signs.map((s) => s.id));
const errors = [];

for (const sign of data.signs) {
  const imgRel = sign.image.replace(/^\//, "");
  const imgPath = path.join(appRoot, "public", imgRel);
  if (!fs.existsSync(imgPath)) {
    errors.push(`${sign.id}: image not found at public${sign.image}`);
  }
  for (const ref of sign.similarTo ?? []) {
    if (!ids.has(ref)) {
      errors.push(`${sign.id}: similarTo "${ref}" does not resolve`);
    }
  }
}

if (errors.length) {
  console.error(`✗ Sign validation failed (${errors.length}):`);
  for (const e of errors) console.error(`  - ${e}`);
  process.exit(1);
}

console.log(`✓ Validated ${data.signs.length} signs (images + similarTo OK)`);
