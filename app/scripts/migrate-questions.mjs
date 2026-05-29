// Downloads the OFFICIAL Israeli theory-test question pool (Ministry of
// Transport open data on data.gov.il) and emits a versioned, committed
// questions.v1.json. As with signs, the data is shipped as a build-time import
// and never fetched at runtime.
//
// Source: data.gov.il dataset "tqhe" — "מאגר השאלות והתשובות הרשמי למבחן נהיגה
// עיוני ממוחשב". Open government data.
//
// Each source record exposes:
//   title2       -> "<num>. <question text>"
//   description4 -> HTML: 4 <li><span> options; the CORRECT option's <span>
//                   carries id="correctAnswer<num>"; an optional <img src=...>;
//                   and a footer listing applicable license classes «B» «C» ...
//   category     -> topic in Hebrew (תמרורים / חוקי התנועה / בטיחות / הכרת הרכב)
//
// NOTE: the dataset encodes the private-vehicle "B" class with a CYRILLIC "В"
// (U+0412), not Latin "B". We filter on that and normalize to Latin "B" in output.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const appRoot = path.resolve(here, "..");

const RESOURCE_ID = "8c0f314f-583d-48b6-9f5f-4483d95f6848"; // tqhe XML resource
const API = `https://data.gov.il/api/3/action/datastore_search?resource_id=${RESOURCE_ID}&limit=5000`;

const CYRILLIC_B = "В"; // 'В' used for the B (private vehicle) class
const TARGET_CLASS = CYRILLIC_B;

const stripTags = (s) => s.replace(/<[^>]+>/g, "").replace(/\s+/g, " ").trim();

function licenseClasses(desc) {
  return [...desc.matchAll(/«([^»]+)»/g)].map((m) =>
    m[1] === CYRILLIC_B ? "B" : m[1],
  );
}

function parseRecord(rec) {
  const m = /^\s*(\d+)\.?\s*(.*)$/s.exec(rec.title2 ?? "");
  if (!m) return null;
  const num = m[1];
  const question = m[2].trim();
  const desc = rec.description4 ?? "";

  const lis = [...desc.matchAll(/<li>(.*?)<\/li>/gs)].map((x) => x[1]);
  if (lis.length !== 4) return null;

  let correctIndex = -1;
  const options = lis.map((li, i) => {
    if (li.includes("correctAnswer")) correctIndex = i;
    return stripTags(li);
  });
  if (correctIndex < 0) return null;

  const imgSrc = /src="([^"]+)"/.exec(desc)?.[1] ?? null;
  const imageId = imgSrc ? /TQ_PIC_(\w+)\.jpg/i.exec(imgSrc)?.[1] ?? null : null;

  return {
    id: num,
    question,
    options,
    correctIndex,
    category: rec.category ?? "",
    classes: licenseClasses(desc),
    imageUrl: imgSrc, // official gov.il URL; localize into public/ before relying offline
    imageId,
  };
}

const res = await fetch(API, { headers: { "User-Agent": "tamrurim-migrate" } });
if (!res.ok) throw new Error(`data.gov.il fetch failed: ${res.status}`);
const json = await res.json();
if (!json.success) throw new Error("data.gov.il API returned success=false");

const records = json.result.records;
const all = records.map(parseRecord).filter(Boolean);
const questions = all
  .filter((q) => q.classes.includes("B"))
  .sort((a, b) => Number(a.id) - Number(b.id));

const categories = [...new Set(questions.map((q) => q.category))];

const out = {
  version: 1,
  generatedAt: new Date().toISOString(),
  source: "data.gov.il dataset tqhe (Israeli Ministry of Transport, official pool)",
  license: "Israeli Government open data",
  licenseClass: "B",
  categories,
  questions,
};

const outPath = path.join(appRoot, "data", "questions.v1.json");
fs.mkdirSync(path.dirname(outPath), { recursive: true });
fs.writeFileSync(outPath, JSON.stringify(out, null, 2) + "\n", "utf8");

const withImg = questions.filter((q) => q.imageUrl).length;
console.log(
  `Wrote ${questions.length} category-B questions (${withImg} with images) ` +
    `across ${categories.length} topics to ${path.relative(appRoot, outPath)}`,
);
