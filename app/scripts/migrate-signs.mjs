// Converts the legacy signs.js dataset into a versioned, validated signs.v1.json.
// Heuristic `similarTo`: for each sign, the nearest signs by numeric code within the
// same category (good-enough hard-mode distractors; hand-tunable later).
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const appRoot = path.resolve(here, "..");
const repoRoot = path.resolve(appRoot, "..");

const legacySrc = fs.readFileSync(
  path.join(repoRoot, "legacy", "signs.js"),
  "utf8",
);

// The legacy file declares `const SIGNS` / `const CATEGORIES` without exports.
// Evaluate it in an isolated function scope and hand the bindings back.
const extract = new Function(`${legacySrc}\nreturn { SIGNS, CATEGORIES };`);
const { SIGNS, CATEGORIES } = extract();

// Numeric portion of a code, ignoring letter/direction suffixes (e.g. "112L" -> 112).
const numericCode = (code) => parseInt(String(code).match(/\d+/)?.[0] ?? "0", 10);

const SIMILAR_COUNT = 4;

const signs = SIGNS.map((s) => {
  const sameCat = SIGNS.filter((o) => o.cat === s.cat && o.code !== s.code);
  const similarTo = sameCat
    .map((o) => ({
      code: o.code,
      dist: Math.abs(numericCode(o.code) - numericCode(s.code)),
    }))
    .sort((a, b) => a.dist - b.dist)
    .slice(0, SIMILAR_COUNT)
    .map((o) => o.code);

  return {
    id: s.code,
    category: s.cat,
    categoryHe: CATEGORIES[s.cat]?.name ?? s.cat,
    image: `/signs/${s.code}.svg`,
    name: s.name,
    meaning: s.desc,
    tags: [],
    similarTo,
  };
});

const out = {
  version: 1,
  generatedAt: new Date().toISOString(),
  categories: Object.fromEntries(
    Object.entries(CATEGORIES).map(([id, v]) => [id, v.name]),
  ),
  signs,
};

const outPath = path.join(appRoot, "data", "signs.v1.json");
fs.mkdirSync(path.dirname(outPath), { recursive: true });
fs.writeFileSync(outPath, JSON.stringify(out, null, 2) + "\n", "utf8");

console.log(
  `Wrote ${signs.length} signs to ${path.relative(appRoot, outPath)}`,
);
