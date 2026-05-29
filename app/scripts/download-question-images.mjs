// One-off: download the official question images referenced by questions.v1.json
// into app/public/questions/{imageId}.jpg, then rewrite each question's `image`
// to the local path. Like signs, images are then shipped/precached locally and
// never fetched at runtime. Re-running skips files already on disk.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const appRoot = path.resolve(here, "..");
const dataPath = path.join(appRoot, "data", "questions.v1.json");
const outDir = path.join(appRoot, "public", "questions");

const data = JSON.parse(fs.readFileSync(dataPath, "utf8"));
fs.mkdirSync(outDir, { recursive: true });

const withImg = data.questions.filter((q) => q.imageUrl && q.imageId);
const unique = new Map(); // imageId -> url
for (const q of withImg) unique.set(q.imageId, q.imageUrl);

console.log(`${withImg.length} questions reference ${unique.size} unique images.`);

let downloaded = 0;
let skipped = 0;
const failures = [];

async function fetchOne(imageId, url) {
  const dest = path.join(outDir, `${imageId}.jpg`);
  if (fs.existsSync(dest) && fs.statSync(dest).size > 0) {
    skipped++;
    return;
  }
  try {
    const res = await fetch(url, { headers: { "User-Agent": "tamrurim-migrate" } });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const buf = Buffer.from(await res.arrayBuffer());
    if (buf.length === 0) throw new Error("empty body");
    fs.writeFileSync(dest, buf);
    downloaded++;
  } catch (err) {
    failures.push(`${imageId}: ${err.message}`);
  }
}

// Simple concurrency pool.
const entries = [...unique.entries()];
const CONCURRENCY = 8;
let cursor = 0;
async function worker() {
  while (cursor < entries.length) {
    const [id, url] = entries[cursor++];
    await fetchOne(id, url);
    if ((downloaded + skipped) % 50 === 0) {
      process.stdout.write(`\r  progress: ${downloaded} dl / ${skipped} skip / ${failures.length} fail`);
    }
  }
}
await Promise.all(Array.from({ length: CONCURRENCY }, worker));
process.stdout.write("\n");

if (failures.length) {
  console.error(`✗ ${failures.length} downloads failed:`);
  for (const f of failures.slice(0, 20)) console.error(`  - ${f}`);
  if (failures.length > 20) console.error(`  ... and ${failures.length - 20} more`);
}

// Rewrite the JSON to point at local images (only for those that now exist).
let rewritten = 0;
for (const q of data.questions) {
  if (q.imageId) {
    const dest = path.join(outDir, `${q.imageId}.jpg`);
    if (fs.existsSync(dest)) {
      q.image = `/questions/${q.imageId}.jpg`;
      rewritten++;
    }
  } else {
    q.image = null;
  }
}
fs.writeFileSync(dataPath, JSON.stringify(data, null, 2) + "\n", "utf8");

console.log(
  `Done. downloaded=${downloaded} skipped=${skipped} failed=${failures.length}. ` +
    `Rewrote local image path for ${rewritten} questions.`,
);
if (failures.length) process.exit(1);
