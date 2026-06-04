// Stage 4: retrieve relevant source chunks for each lesson cluster.
//
// Output files:
//   data/content/source_chunks.json
//   data/content/lesson_source_retrieval.json
//
// This stage deliberately separates the global chunk store from the per-lesson
// retrieval map. Lesson generation can pass only the chunk IDs referenced by a
// lesson, then dereference them from source_chunks.json.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const appRoot = path.resolve(here, "..");
const contentDir = path.join(appRoot, "data", "content");

const lessonsPath = path.join(contentDir, "lesson_clusters.json");
const questionsPath = path.join(contentDir, "questions.json");
const signsPath = path.join(appRoot, "data", "signs.v1.json");
const sourceChunksPath = path.join(contentDir, "source_chunks.json");
const retrievalPath = path.join(contentDir, "lesson_source_retrieval.json");

const TRAFFIC_REGS_API =
  "https://he.wikisource.org/w/api.php?action=parse&page=%D7%AA%D7%A7%D7%A0%D7%95%D7%AA_%D7%94%D7%AA%D7%A2%D7%91%D7%95%D7%A8%D7%94&prop=text&format=json";
const TRAFFIC_REGS_URL =
  "https://he.wikisource.org/wiki/%D7%AA%D7%A7%D7%A0%D7%95%D7%AA_%D7%94%D7%AA%D7%A2%D7%91%D7%95%D7%A8%D7%94";

const lessonsFile = JSON.parse(fs.readFileSync(lessonsPath, "utf8"));
const questionsFile = JSON.parse(fs.readFileSync(questionsPath, "utf8"));
const signsFile = JSON.parse(fs.readFileSync(signsPath, "utf8"));

const questionsById = new Map(
  questionsFile.questions.map((question) => [question.id, question]),
);
const signsById = new Map(signsFile.signs.map((sign) => [sign.id, sign]));

const HEBREW_STOPWORDS = new Set([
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
  "חייב",
  "מותר",
  "אסור",
  "רשאי",
  "תמרור",
  "תמרורים",
  "התמרור",
]);

function normalizeText(value) {
  return String(value ?? "")
    .replace(/&quot;/g, '"')
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&#39;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/[־–—]/g, "-")
    .replace(/\s+/g, " ")
    .trim();
}

function stripHtml(value) {
  return normalizeText(
    String(value ?? "")
      .replace(/<style[\s\S]*?<\/style>/gi, " ")
      .replace(/<script[\s\S]*?<\/script>/gi, " ")
      .replace(/<sup[\s\S]*?<\/sup>/gi, " ")
      .replace(/<[^>]+>/g, " "),
  );
}

function tokenise(text) {
  return normalizeText(text)
    .toLowerCase()
    .match(/[א-תa-z0-9"׳״-]{3,}/g)
    ?.filter((token) => !HEBREW_STOPWORDS.has(token)) ?? [];
}

function termCounts(tokens) {
  const counts = new Map();
  for (const token of tokens) counts.set(token, (counts.get(token) ?? 0) + 1);
  return counts;
}

function keywordOccurrences(haystack, needle) {
  const escaped = needle.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return [...haystack.matchAll(new RegExp(escaped, "g"))].length;
}

function cleanSectionNumber(value) {
  return normalizeText(value).replace(/\.$/, "");
}

function extractClass(attrs) {
  return /class=["']([^"']+)["']/i.exec(attrs)?.[1] ?? "";
}

function headingLevel(tag) {
  return tag === "h2" ? 2 : tag === "h3" ? 3 : null;
}

function chunkLongText(article) {
  const maxLength = 1400;
  const text = article.text;
  if (text.length <= maxLength) return [article];

  const sentences = text.split(/(?<=[.;:׃!?])\s+/);
  const chunks = [];
  let buffer = "";
  for (const sentence of sentences) {
    if ((buffer + " " + sentence).trim().length > maxLength && buffer) {
      chunks.push(buffer.trim());
      buffer = sentence;
    } else {
      buffer = `${buffer} ${sentence}`.trim();
    }
  }
  if (buffer) chunks.push(buffer.trim());

  return chunks.map((chunkText, index) => ({
    ...article,
    chunk_id: `${article.chunk_id}-part-${index + 1}`,
    text: chunkText,
    part: index + 1,
    part_count: chunks.length,
  }));
}

async function fetchTrafficRegulationChunks() {
  const response = await fetch(TRAFFIC_REGS_API, {
    headers: { "User-Agent": "tamrurim-source-retrieval/1.0" },
  });
  if (!response.ok) {
    throw new Error(`Wikisource traffic regulations fetch failed: ${response.status}`);
  }

  const json = await response.json();
  const html = json.parse?.text?.["*"];
  if (!html) throw new Error("Wikisource parse response did not include HTML text");

  const items = [...html.matchAll(/<(h2|h3|div)\b([^>]*)>([\s\S]*?)<\/\1>/gi)];
  const articles = [];
  let chapter = null;
  let sectionGroup = null;
  let current = null;

  function flush() {
    if (!current) return;
    current.text = normalizeText(current.text_parts.join(" "));
    delete current.text_parts;
    if (current.text.length >= 40) articles.push(current);
    current = null;
  }

  for (const match of items) {
    const [, tag, attrs, inner] = match;
    const cls = extractClass(attrs);
    const text = stripHtml(inner);
    if (!text) continue;

    const level = headingLevel(tag);
    if (level === 2 && !text.includes("תוכן עניינים")) {
      flush();
      chapter = text;
      sectionGroup = null;
      continue;
    }
    if (level === 3 && !text.includes("תקנות לביצוע")) {
      flush();
      sectionGroup = text;
      continue;
    }

    if (cls.includes("law-number")) {
      const section = cleanSectionNumber(text);
      if (/^\(.+\)$/.test(section)) {
        if (current) current.text_parts.push(section);
        continue;
      }
      flush();
      current = {
        chunk_id: `traffic-regs-${section.replace(/[^\dא-תA-Za-z]+/g, "-")}`,
        source_id: "traffic-regulations-wikisource",
        title: "תקנות התעבורה",
        section,
        section_title: "",
        chapter,
        section_group: sectionGroup,
        url: `${TRAFFIC_REGS_URL}#${encodeURIComponent(section)}`,
        text_parts: [],
        claim_types: ["legal", "traffic_behavior", "vehicle_operation"],
        source_status:
          "public_legal_text_mirror_pending_official_gov_il_full_text_ingestion",
      };
      continue;
    }

    if (!current) continue;
    if (cls.includes("law-desc")) {
      current.section_title = text;
    } else if (cls.includes("law-content")) {
      current.text_parts.push(text);
    }
  }
  flush();

  const chunks = articles.flatMap(chunkLongText).map((chunk) => ({
    ...chunk,
    text: normalizeText(
      [chunk.section_title, chunk.text].filter(Boolean).join(" - "),
    ),
  }));

  return chunks;
}

function buildSignChunks() {
  return signsFile.signs.map((sign) => ({
    chunk_id: `sign-board-${sign.id}`,
    source_id: "signs-v1-local",
    title: "לוח התמרורים - מאגר תמרורים מקומי",
    section: `תמרור ${sign.id}`,
    section_title: sign.name,
    url: sign.image,
    text: normalizeText(
      [
        `תמרור ${sign.id}`,
        sign.categoryHe,
        sign.name,
        sign.meaning,
        sign.tags?.join(" "),
      ].join(". "),
    ),
    claim_types: ["sign", "road_marking", "traffic_light"],
    source_status:
      "local_sign_dataset_derived_from_road_sign_assets_pending_official_pdf_verification",
  }));
}

function buildQuestionBankSourceChunks() {
  return questionsFile.questions.map((question) => ({
    chunk_id: `official-question-${question.id}`,
    source_id: question.source_id,
    title: "מאגר השאלות והתשובות הרשמי למבחן נהיגה עיוני ממוחשב",
    section: `שאלה ${question.official_id}`,
    section_title: question.category,
    url: "https://data.gov.il/dataset/tqhe",
    text: normalizeText(
      [
        `שאלה ${question.official_id}: ${question.question}`,
        `תשובה נכונה: ${question.correct_answer}`,
        `קטגוריה: ${question.category}`,
      ].join(" "),
    ),
    claim_types: ["official_question", "answer_key", "exam_category"],
    source_status: "official_data_gov_il_question_bank",
  }));
}

function buildDocumentFrequencies(chunks) {
  const df = new Map();
  for (const chunk of chunks) {
    const tokens = new Set(tokenise(chunk.text));
    for (const token of tokens) df.set(token, (df.get(token) ?? 0) + 1);
  }
  return df;
}

function relevantSignIdsForLesson(lesson, lessonQuestions) {
  const signIds = new Set();
  const text = normalizeText(
    [
      lesson.title,
      lesson.keywords.join(" "),
      lessonQuestions
        .map((question) => `${question.question} ${question.answers.join(" ")}`)
        .join(" "),
    ].join(" "),
  );

  const signIdPattern =
    lesson.subject_id === "signs_lights_markings"
      ? /(?:תמרור|תמרורים)?\s*(\d{3}[א-תA-Za-z]?)/g
      : /תמרור(?:ים)?\s*(\d{3}[א-תA-Za-z]?)/g;

  for (const match of text.matchAll(signIdPattern)) {
    const id = match[1];
    if (signsById.has(id)) signIds.add(id);
  }

  if (
    /עצור|תן זכות קדימה|זכות קדימה/.test(text) &&
    (lesson.subject_id === "signs_lights_markings" ||
      ["right-of-way-general", "stop-and-yield-intersections"].includes(lesson.lesson_id))
  ) {
    for (const id of ["301", "302", "303"]) if (signsById.has(id)) signIds.add(id);
  }
  if (
    /רמזור|אור אדום|אור ירוק|אור צהוב/.test(text) &&
    lesson.lesson_id === "traffic-lights"
  ) {
    for (const id of ["701", "702", "703", "707"]) if (signsById.has(id)) signIds.add(id);
  }

  return signIds;
}

function sourceBoostForLesson(lesson, chunk) {
  let boost = 0;
  if (chunk.source_id === "traffic-regulations-wikisource") {
    if (lesson.subject_id !== "signs_lights_markings") boost += 0.08;
    if (/תקנות|חוק|חובה|אסור|מותר|רישיון|מהירות|זכות קדימה/.test(lesson.title)) {
      boost += 0.05;
    }
  }
  if (chunk.source_id === "signs-v1-local" && lesson.subject_id === "signs_lights_markings") {
    boost += 0.1;
  }
  if (chunk.source_id === "official-theory-question-bank-he") {
    boost -= 0.05;
  }
  return boost;
}

function scoreChunkForLesson(lesson, lessonQuestions, chunk, df, totalChunks) {
  const query = normalizeText(
    [
      lesson.title,
      lesson.keywords.join(" "),
      lesson.seed_keywords?.join(" ") ?? "",
      lessonQuestions
        .slice(0, 20)
        .map((question) => `${question.question} ${question.correct_answer}`)
        .join(" "),
    ].join(" "),
  );
  const queryTerms = termCounts(tokenise(query));
  const chunkTerms = termCounts(tokenise(chunk.text));

  let score = sourceBoostForLesson(lesson, chunk);
  for (const [term, queryCount] of queryTerms.entries()) {
    const chunkCount = chunkTerms.get(term) ?? 0;
    if (!chunkCount) continue;
    const idf = Math.log((1 + totalChunks) / (1 + (df.get(term) ?? 0))) + 1;
    score += Math.min(queryCount, 3) * Math.min(chunkCount, 4) * idf * 0.006;
  }

  for (const keyword of lesson.keywords.slice(0, 10)) {
    const count = keywordOccurrences(chunk.text, keyword);
    if (count) score += count * (keyword.includes(" ") ? 0.06 : 0.025);
  }
  for (const keyword of lesson.seed_keywords?.slice(0, 8) ?? []) {
    const count = keywordOccurrences(chunk.text, keyword);
    if (count) score += count * (keyword.includes(" ") ? 0.08 : 0.03);
  }

  return score;
}

function uniqueSorted(ids) {
  return [...new Set(ids)].sort((a, b) => a.localeCompare(b, "he"));
}

const generatedAt = new Date().toISOString();
let trafficChunks = [];
let trafficError = null;
try {
  trafficChunks = await fetchTrafficRegulationChunks();
} catch (error) {
  trafficError = String(error?.message ?? error);
  console.warn(`Warning: traffic-regulations ingest failed: ${trafficError}`);
}

const signChunks = buildSignChunks();
const questionBankChunks = buildQuestionBankSourceChunks();
const sourceChunks = [...trafficChunks, ...signChunks, ...questionBankChunks];
const df = buildDocumentFrequencies(sourceChunks);
const sourceChunksById = new Map(sourceChunks.map((chunk) => [chunk.chunk_id, chunk]));

const retrievalLessons = lessonsFile.lessons.map((lesson) => {
  const lessonQuestions = lesson.question_ids
    .map((id) => questionsById.get(id))
    .filter(Boolean);
  const relevantSignIds = relevantSignIdsForLesson(lesson, lessonQuestions);

  const scored = sourceChunks
    .filter((chunk) => !chunk.chunk_id.startsWith("official-question-"))
    .filter((chunk) => {
      if (chunk.source_id !== "signs-v1-local") return true;
      if (lesson.subject_id === "signs_lights_markings") return true;
      return relevantSignIds.has(chunk.chunk_id.replace("sign-board-", ""));
    })
    .map((chunk) => ({
      chunk_id: chunk.chunk_id,
      score: scoreChunkForLesson(lesson, lessonQuestions, chunk, df, sourceChunks.length),
    }))
    .filter((item) => item.score > 0.08)
    .sort((a, b) => b.score - a.score);

  const selected = [];
  for (const signId of relevantSignIds) {
    const chunkId = `sign-board-${signId}`;
    if (sourceChunksById.has(chunkId)) selected.push(chunkId);
  }
  for (const item of scored) {
    if (selected.length >= 12) break;
    selected.push(item.chunk_id);
  }

  for (const questionId of lesson.question_ids.slice(0, 8)) {
    selected.push(`official-question-${questionId}`);
  }

  const sourceChunkIds = uniqueSorted(selected).slice(0, 20);

  return {
    lesson_id: lesson.lesson_id,
    subject: lesson.subject,
    title: lesson.title,
    questions: lesson.question_ids,
    source_chunks: sourceChunkIds,
    retrieval_debug: {
      selected_count: sourceChunkIds.length,
      top_scores: scored.slice(0, 8),
    },
  };
});

const sourceChunksOut = {
  version: 1,
  generated_at: generatedAt,
  notes: [
    "traffic-regulations-wikisource is a public legal-text mirror used because gov.il full-text/PDF access was not fetchable in this shell session.",
    "signs-v1-local chunks must be verified against the official gov.il sign-board PDF before auto-publishing legal/sign claims.",
    "official-question-* chunks are official data.gov.il question/answer records and should be used as assessment evidence, not standalone legal authority.",
  ],
  ingest_status: {
    traffic_regulations_wikisource: trafficError
      ? { status: "failed", error: trafficError }
      : { status: "ingested", chunk_count: trafficChunks.length },
    signs_v1_local: { status: "ingested", chunk_count: signChunks.length },
    official_question_bank: {
      status: "ingested",
      chunk_count: questionBankChunks.length,
    },
  },
  chunks: sourceChunks,
};

const retrievalOut = {
  version: 1,
  generated_at: generatedAt,
  method:
    "Lexical source retrieval over lesson title, seed keywords, generated keywords, and assigned official questions. Each lesson receives source chunk IDs only; generator must dereference from source_chunks.json and use no other sources.",
  input_files: {
    lessons: "data/content/lesson_clusters.json",
    questions: "data/content/questions.json",
    source_chunks: "data/content/source_chunks.json",
  },
  lesson_count: retrievalLessons.length,
  lessons: retrievalLessons,
};

fs.writeFileSync(sourceChunksPath, JSON.stringify(sourceChunksOut, null, 2) + "\n", "utf8");
fs.writeFileSync(retrievalPath, JSON.stringify(retrievalOut, null, 2) + "\n", "utf8");

console.log(
  [
    `Wrote ${sourceChunks.length} source chunks to data/content/source_chunks.json`,
    `Wrote retrieval bundles for ${retrievalLessons.length} lessons to data/content/lesson_source_retrieval.json`,
    `Traffic regulation chunks: ${trafficChunks.length}${trafficError ? ` (failed: ${trafficError})` : ""}`,
    `Sign chunks: ${signChunks.length}`,
    `Official question chunks: ${questionBankChunks.length}`,
  ].join("\n"),
);
