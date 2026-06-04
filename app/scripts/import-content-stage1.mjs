// Stage 1 content import for the automatic lesson-writing pipeline.
//
// Downloads the official Hebrew Israeli theory-test question pool from
// data.gov.il, parses the embedded answer HTML, extracts a deterministic
// first-pass keyword set, and writes:
//   data/content/questions.json
//   data/content/sources.json
//   data/content/topic_map.json
//
// This is intentionally rule-based. Embeddings and legal-source ingestion come
// later; this stage should be repeatable, cheap, and auditable.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const appRoot = path.resolve(here, "..");
const outDir = path.join(appRoot, "data", "content");
const publicQuestionsDir = path.join(appRoot, "public", "questions");

const PACKAGE_ID = "tqhe";
const DATASET_URL = "https://data.gov.il/dataset/tqhe";
const PACKAGE_API = `https://data.gov.il/api/3/action/package_show?id=${PACKAGE_ID}`;
const QUESTION_RESOURCE_ID = "bf7cb748-f220-474b-a4d5-2d59f93db28d";
const DATASTORE_API = `https://data.gov.il/api/3/action/datastore_search?resource_id=${QUESTION_RESOURCE_ID}&limit=5000`;
const SOURCE_ID = "official-theory-question-bank-he";
const CYRILLIC_B = "В";

const SUBJECTS = [
  {
    id: "licensing_responsibility_documents",
    title: "רישוי, אחריות ומסמכים",
    description:
      "זכאות לרישיון, דרגות רישיון, נהג חדש, מלווה, מסמכים, ביטוח, אחריות בעל הרכב ופסילה.",
    subtopics: [
      {
        id: "license_eligibility_and_classes",
        title: "זכאות לרישיון ודרגות רישיון",
        keywords: ["רישיון נהיגה", "דרגה", "סוג רכב", "בקשה", "בדיקות", "בחינות"],
      },
      {
        id: "new_driver_and_accompanied_driving",
        title: "נהג חדש ונהיגה עם מלווה",
        keywords: ["נהג חדש", "נוהג חדש", "מלווה", "תווית", "שני נוסעים"],
      },
      {
        id: "documents_insurance_and_vehicle_license",
        title: "מסמכים, ביטוח ורישיון רכב",
        keywords: ["תעודות", "רישיון רכב", "ביטוח", "תעודת ביטוח", "הצגת", "שוטר"],
      },
      {
        id: "owner_responsibility",
        title: "אחריות בעל הרכב",
        keywords: ["בעל רכב", "בעל הרכב", "שליטה ברכב", "הרשה", "אחריות"],
      },
      {
        id: "medical_fitness_and_reporting",
        title: "כשירות רפואית וחובת דיווח",
        keywords: ["בריאות", "רפואי", "מחלה", "בדיקה רפואית", "הודעה"],
      },
      {
        id: "disqualification_fines_and_points",
        title: "פסילה, קנסות ושיטת הניקוד",
        keywords: ["פסילה", "קצין משטרה", "נקודות", "שיטת הניקוד", "קנסות", "בית המשפט"],
      },
    ],
  },
  {
    id: "road_rules_behavior",
    title: "חוקי הדרך והתנהגות בתנועה",
    description:
      "כללי הציות וההתנהגות, נתיבים, מהירות, פניות, עקיפה, זכות קדימה, חניה, מסילות ורכב ביטחון.",
    subtopics: [
      {
        id: "road_language_and_definitions",
        title: "שפת הדרך והגדרות בסיס",
        keywords: [
          "הגדרת",
          "מהי דרך",
          "מהו כביש",
          "דרך עירונית",
          "דרך מהירה",
          "כביש חד",
          "כביש דו",
          "נתיב האטה",
          "נתיב האצה",
          "שול הדרך",
          "שטח הפרדה",
          "מדרכה",
          "קו עצירה",
        ],
      },
      {
        id: "general_road_behavior",
        title: "התנהגות כללית בדרך",
        keywords: ["עובר דרך", "התנהגות", "לנהוג", "נסיעה", "סיכון", "שליטה ברכב"],
      },
      {
        id: "obedience_hierarchy",
        title: "מדרג הציות בדרך",
        keywords: ["ציות", "שוטר", "רמזור", "תמרור", "סימון", "פקח"],
      },
      {
        id: "lanes_and_positioning",
        title: "נתיבים ומיקום בכביש",
        keywords: ["נתיב", "ימין", "צד ימין", "חד סטרי", "דו סטרי", "שול"],
      },
      {
        id: "speed_and_slowing",
        title: "מהירות והאטה",
        keywords: ["מהירות", "קמ\"ש", "האטה", "להאט", "בלימת פתע", "מהירות סבירה"],
      },
      {
        id: "turns_lane_changes_and_reversing",
        title: "סטייה, פניות ונסיעה לאחור",
        keywords: ["פנייה", "פניות", "שמאלה", "ימינה", "פרסה", "סטייה", "נסיעה לאחור"],
      },
      {
        id: "overtaking_and_passing",
        title: "עקיפה ומעבר על פני רכב",
        keywords: ["עקיפה", "לעקוף", "נעקף", "רכב עוקף", "קו הפרדה רצוף"],
      },
      {
        id: "right_of_way_and_intersections",
        title: "זכות קדימה וצמתים",
        keywords: ["זכות קדימה", "צומת", "עצור", "תן זכות קדימה", "כניסה לצומת"],
      },
      {
        id: "pedestrians_and_crosswalks",
        title: "הולכי רגל ומעברי חצייה",
        keywords: ["הולך רגל", "הולכי רגל", "מעבר חצייה", "חצייה", "ילדים"],
      },
      {
        id: "parking_stopping_and_standing",
        title: "חניה, עצירה ועמידה",
        keywords: ["חניה", "חנייה", "עצירה", "עמידה", "להחנות", "תחנת אוטובוס", "12 מטר"],
      },
      {
        id: "railway_crossings",
        title: "מפגש מסילת ברזל",
        keywords: ["מסילת ברזל", "רכבת", "מפגש מסילה", "מחסום"],
      },
      {
        id: "emergency_vehicles",
        title: "רכב ביטחון",
        keywords: ["רכב ביטחון", "אמבולנס", "משטרה", "כיבוי", "סירנה"],
      },
      {
        id: "passengers_cargo_and_towing",
        title: "נוסעים, מטען וגרירה",
        keywords: ["נוסעים", "מטען", "הובלה", "גרירה", "גרור", "דלתות"],
      },
    ],
  },
  {
    id: "signs_lights_markings",
    title: "תמרורים, רמזורים וסימוני דרך",
    description:
      "קבוצות תמרורים, תמרורי זכות קדימה, רמזורים, סימוני כביש, עבודות בדרך ותחבורה ציבורית.",
    subtopics: [
      {
        id: "sign_groups_and_meanings",
        title: "קבוצות תמרורים ומשמעותן",
        keywords: ["תמרור", "תמרורים", "אזהרה", "איסור", "הוריה", "מודיעין"],
      },
      {
        id: "priority_signs",
        title: "תמרורי זכות קדימה",
        keywords: ["עצור", "תן זכות קדימה", "זכות קדימה", "תמרור 301", "תמרור 302"],
      },
      {
        id: "traffic_lights",
        title: "רמזורים",
        keywords: ["רמזור", "אור אדום", "אור ירוק", "אור צהוב", "חץ"],
      },
      {
        id: "road_markings",
        title: "סימוני דרך",
        keywords: ["קו הפרדה", "קו עצירה", "חצים", "סימון", "סימוני", "פס לבן"],
      },
      {
        id: "work_zone_and_public_transport_signs",
        title: "עבודות בדרך ותחבורה ציבורית",
        keywords: ["עבודות", "תחבורה ציבורית", "נתיב תחבורה ציבורית", "אוטובוס", "רכבת קלה"],
      },
    ],
  },
  {
    id: "safety_defensive_driving",
    title: "בטיחות ונהיגה מונעת",
    description:
      "סיכון, זמן תגובה, מרחק עצירה, אלכוהול, עייפות, הסחות דעת, מזג אוויר, משתמשים פגיעים ותאונות.",
    subtopics: [
      {
        id: "reaction_distance_and_stopping",
        title: "זמן תגובה ומרחק עצירה",
        keywords: ["זמן תגובה", "מרחק עצירה", "מרחק בלימה", "בלימה", "ריווח", "מרחק"],
      },
      {
        id: "speed_risk_and_defensive_driving",
        title: "מהירות, סיכון ונהיגה מונעת",
        keywords: ["סיכון", "נהיגה מונעת", "מהירות", "תאונה", "בלימת פתע"],
      },
      {
        id: "distraction_phone_and_attention",
        title: "הסחות דעת וטלפון",
        keywords: ["טלפון", "נייד", "מסך", "מערכת בידור", "הסחת דעת"],
      },
      {
        id: "alcohol_drugs_and_medication",
        title: "אלכוהול, סמים ותרופות",
        keywords: ["שכרות", "אלכוהול", "סמים", "תרופות", "בדיקת נשיפה", "בדיקת שכרות"],
      },
      {
        id: "fatigue_health_and_fitness_to_drive",
        title: "עייפות וכשירות לנהיגה",
        keywords: ["עייפות", "חולשה", "מצב נפשי", "שליטה ברכב", "כשירות"],
      },
      {
        id: "night_weather_and_visibility",
        title: "לילה, מזג אוויר וראות",
        keywords: ["לילה", "גשם", "ערפל", "ראות", "סינוור", "כביש רטוב", "שמשה"],
      },
      {
        id: "vulnerable_road_users",
        title: "משתמשי דרך פגיעים",
        keywords: ["ילדים", "הולכי רגל", "רוכב אופניים", "אופניים", "קורקינט"],
      },
      {
        id: "accident_duties",
        title: "תאונת דרכים וחובות הנהג",
        keywords: ["תאונת דרכים", "נפגע", "נזק", "הריגה", "פרטים", "עזרה"],
      },
      {
        id: "seatbelts_and_child_restraints",
        title: "חגורות בטיחות ומושבי ילדים",
        keywords: ["חגורת בטיחות", "חגורות", "מושב מגביה", "ילד", "פעוט"],
      },
    ],
  },
  {
    id: "vehicle_safe_operation",
    title: "הכרת הרכב ותפעול בטוח",
    description:
      "מערכות הרכב, בלמים, צמיגים, אורות, מראות, ציוד חובה, תקלות, תחזוקה ותפעול חירום.",
    subtopics: [
      {
        id: "vehicle_control_and_visibility",
        title: "שליטה ברכב, מראות וראות",
        keywords: ["הגה", "כידון", "מראות", "שדה ראייה", "שליטה", "שמשה"],
      },
      {
        id: "brakes",
        title: "בלמים ונורות אזהרה",
        keywords: ["בלמים", "בלם", "נורת בלמים", "מערכת בלמים", "בלמי שירות"],
      },
      {
        id: "tires_and_grip",
        title: "צמיגים ואחיזת כביש",
        keywords: ["צמיג", "צמיגים", "חריצי הצמיג", "לחץ אוויר", "אחיזה"],
      },
      {
        id: "lights_and_lamps",
        title: "אורות ופנסים",
        keywords: ["אורות", "פנס", "פנסים", "אור דרך", "אור מעבר", "ערפל", "בלימה"],
      },
      {
        id: "vehicle_equipment_and_breakdowns",
        title: "ציוד חובה ותקלות בדרך",
        keywords: ["אפוד זוהר", "גלגל חילוף", "מגבה", "תקלה", "התקלקל", "מטפה"],
      },
      {
        id: "maintenance_test_and_vehicle_condition",
        title: "תחזוקה, טסט ומצב הרכב",
        keywords: ["מבחן רישוי", "טסט", "ליקויים", "תחזוקה", "מצב הרכב", "רכב מיושן"],
      },
      {
        id: "special_vehicles",
        title: "כלי רכב מיוחדים",
        keywords: ["טרקטורון", "טרקטור", "מכונה ניידת", "רכב איטי", "זוטובוס"],
      },
    ],
  },
];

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
  "ברכב",
  "רכב",
  "נהג",
  "נוהג",
  "חייב",
  "מותר",
  "אסור",
  "רשאי",
]);

function normalizeText(value) {
  return String(value ?? "")
    .replace(/&quot;/g, '"')
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/\s+/g, " ")
    .trim();
}

function stripTags(value) {
  return normalizeText(String(value ?? "").replace(/<[^>]+>/g, " "));
}

function licenseClasses(desc) {
  return [...desc.matchAll(/«([^»]+)»/g)].map((m) =>
    m[1].trim() === CYRILLIC_B ? "B" : m[1].trim(),
  );
}

function questionId(rawId) {
  const n = Number(rawId);
  return Number.isFinite(n) ? String(n) : String(rawId).replace(/^0+/, "");
}

function localImagePath(imageId) {
  if (!imageId) return null;
  const rel = `/questions/${imageId}.jpg`;
  return fs.existsSync(path.join(publicQuestionsDir, `${imageId}.jpg`))
    ? rel
    : null;
}

function parseRecord(rec) {
  const titleMatch = /^\s*(\d+)\.?\s*(.*)$/s.exec(rec.title2 ?? "");
  if (!titleMatch) return null;

  const rawId = titleMatch[1];
  const id = questionId(rawId);
  const question = normalizeText(titleMatch[2]);
  const desc = rec.description4 ?? "";
  const optionHtml = [...desc.matchAll(/<li>(.*?)<\/li>/gs)].map((x) => x[1]);
  if (optionHtml.length !== 4) return null;

  let correctAnswerIndex = -1;
  const answers = optionHtml.map((html, index) => {
    if (/correctAnswer/i.test(html)) correctAnswerIndex = index;
    return stripTags(html);
  });
  if (correctAnswerIndex < 0) return null;

  const imageUrl = /<img[^>]+src=["']([^"']+)["']/i.exec(desc)?.[1] ?? null;
  const imageId = imageUrl
    ? /TQ_PIC_([\w-]+)\.jpg/i.exec(imageUrl)?.[1] ?? null
    : null;
  const classes = licenseClasses(desc);
  if (!classes.includes("B")) return null;

  const textForKeywords = [
    question,
    answers.join(" "),
    rec.category ?? "",
  ].join(" ");

  return {
    id,
    official_id: rawId,
    language: "he",
    category: normalizeText(rec.category ?? ""),
    question,
    answers,
    correct_answer: answers[correctAnswerIndex],
    correct_answer_index: correctAnswerIndex,
    image: localImagePath(imageId),
    image_url: imageUrl,
    image_id: imageId,
    license_class: "B",
    license_classes: classes,
    keywords: extractKeywords(textForKeywords),
    source_id: SOURCE_ID,
    source_record_id: rec._id,
    published_at: rec.pubDate ?? null,
  };
}

function keywordOccurrences(haystack, needle) {
  const escaped = needle.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return [...haystack.matchAll(new RegExp(escaped, "g"))].length;
}

function extractKeywords(text) {
  const normalized = normalizeText(text);
  const keywords = new Map();

  for (const subject of SUBJECTS) {
    for (const subtopic of subject.subtopics) {
      for (const keyword of subtopic.keywords) {
        const count = keywordOccurrences(normalized, keyword);
        if (count > 0) keywords.set(keyword, (keywords.get(keyword) ?? 0) + count * 3);
      }
    }
  }

  for (const match of normalized.matchAll(/תמרור\s*\d+[א-תA-Za-z]?/g)) {
    keywords.set(match[0], (keywords.get(match[0]) ?? 0) + 4);
  }

  for (const word of normalized.match(/[א-תA-Za-z0-9"׳״-]{3,}/g) ?? []) {
    if (HEBREW_STOPWORDS.has(word)) continue;
    keywords.set(word, (keywords.get(word) ?? 0) + 1);
  }

  return [...keywords.entries()]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], "he"))
    .slice(0, 12)
    .map(([keyword]) => keyword);
}

function scoreSubtopic(question, subject, subtopic) {
  const text = [
    question.category,
    question.question,
    question.answers.join(" "),
    question.keywords.join(" "),
  ].join(" ");
  let score = 0;

  for (const keyword of subtopic.keywords) {
    score += keywordOccurrences(text, keyword) * 5;
  }

  return score;
}

function candidateSubjectsFor(question) {
  if (question.category === "תמרורים") {
    return SUBJECTS.filter((subject) => subject.id === "signs_lights_markings");
  }
  if (question.category === "הכרת הרכב") {
    return SUBJECTS.filter((subject) => subject.id === "vehicle_safe_operation");
  }
  if (question.category === "בטיחות") {
    return SUBJECTS.filter((subject) =>
      ["safety_defensive_driving", "vehicle_safe_operation"].includes(subject.id),
    );
  }
  return SUBJECTS;
}

function assignTopic(question) {
  let best = {
    subject_id: "road_rules_behavior",
    subtopic_id: "general_road_behavior",
    score: 0,
  };

  for (const subject of candidateSubjectsFor(question)) {
    for (const subtopic of subject.subtopics) {
      const score = scoreSubtopic(question, subject, subtopic);
      if (score > best.score) {
        best = { subject_id: subject.id, subtopic_id: subtopic.id, score };
      }
    }
  }

  if (best.score === 0) {
    if (question.category === "תמרורים") {
      best = {
        subject_id: "signs_lights_markings",
        subtopic_id: "sign_groups_and_meanings",
        score: 1,
      };
    } else if (question.category === "בטיחות") {
      best = {
        subject_id: "safety_defensive_driving",
        subtopic_id: "speed_risk_and_defensive_driving",
        score: 1,
      };
    } else if (question.category === "הכרת הרכב") {
      best = {
        subject_id: "vehicle_safe_operation",
        subtopic_id: "maintenance_test_and_vehicle_condition",
        score: 1,
      };
    } else if (question.category === "חוקי התנועה") {
      best = {
        subject_id: "road_rules_behavior",
        subtopic_id: "general_road_behavior",
        score: 1,
      };
    }
  }

  return best;
}

async function fetchJson(url) {
  const res = await fetch(url, {
    headers: { "User-Agent": "tamrurim-content-import/1.0" },
  });
  if (!res.ok) throw new Error(`${url} failed: ${res.status} ${res.statusText}`);
  const json = await res.json();
  if (!json.success) throw new Error(`${url} returned success=false`);
  return json.result;
}

function buildSources(packageInfo, datastoreResult, generatedAt) {
  const questionResource =
    packageInfo.resources?.find((resource) => resource.id === QUESTION_RESOURCE_ID) ??
    null;

  return {
    version: 1,
    generated_at: generatedAt,
    note:
      "Stage 1 ingests the official question bank. Legal regulations, sign-board text, and syllabus sources are registered here but still need full text ingestion before lesson generation.",
    sources: [
      {
        source_id: SOURCE_ID,
        title: packageInfo.title,
        section: "data.gov.il package tqhe / resource TheoryExamHE-DATA.xlsx",
        url: DATASET_URL,
        api_url: PACKAGE_API,
        resource_id: QUESTION_RESOURCE_ID,
        resource_url: questionResource?.url ?? null,
        text: "",
        effective_date: questionResource?.last_modified ?? packageInfo.metadata_modified ?? null,
        metadata_modified: packageInfo.metadata_modified ?? null,
        license: packageInfo.license_title ?? "Creative Commons Attribution",
        license_id: packageInfo.license_id ?? "cc-by",
        license_url: packageInfo.license_url ?? null,
        organization: packageInfo.organization?.title ?? null,
        ingestion_status: "ingested_structured_questions",
        records_count: datastoreResult.total ?? datastoreResult.records?.length ?? null,
        claim_types: ["official_question", "answer_key", "exam_category"],
      },
      {
        source_id: "traffic-regulations",
        title: "תקנות התעבורה",
        section: null,
        url: null,
        text: "",
        effective_date: null,
        ingestion_status: "pending_full_text_ingestion",
        claim_types: ["legal", "traffic_behavior", "vehicle_operation"],
      },
      {
        source_id: "official-road-sign-board",
        title: "לוח התמרורים הרשמי",
        section: null,
        url: null,
        text: "",
        effective_date: null,
        ingestion_status: "pending_full_text_ingestion",
        claim_types: ["sign", "road_marking", "traffic_light"],
      },
      {
        source_id: "driving-syllabus-class-b",
        title: "סילבוס לימוד נהיגה לרישיון דרגה B",
        section: null,
        url: null,
        text: "",
        effective_date: null,
        ingestion_status: "pending_full_text_ingestion",
        claim_types: ["syllabus", "learning_objective", "license_class_b"],
      },
    ],
  };
}

function buildTopicMap(questions, generatedAt) {
  const topicAssignments = new Map();
  const questionTopics = {};

  for (const question of questions) {
    const assignment = assignTopic(question);
    questionTopics[question.id] = assignment;
    const key = `${assignment.subject_id}/${assignment.subtopic_id}`;
    if (!topicAssignments.has(key)) topicAssignments.set(key, []);
    topicAssignments.get(key).push(question.id);
  }

  const subjects = SUBJECTS.map((subject) => ({
    id: subject.id,
    title: subject.title,
    description: subject.description,
    question_ids: subject.subtopics.flatMap((subtopic) =>
      topicAssignments.get(`${subject.id}/${subtopic.id}`) ?? [],
    ),
    subtopics: subject.subtopics.map((subtopic) => ({
      id: subtopic.id,
      title: subtopic.title,
      keywords: subtopic.keywords,
      question_ids: topicAssignments.get(`${subject.id}/${subtopic.id}`) ?? [],
    })),
  })).map((subject) => ({
    ...subject,
    question_count: subject.question_ids.length,
    subtopics: subject.subtopics.map((subtopic) => ({
      ...subtopic,
      question_count: subtopic.question_ids.length,
    })),
  }));

  return {
    version: 1,
    generated_at: generatedAt,
    method:
      "Deterministic rule-based first pass using official category plus Hebrew keyword scoring. Embedding clustering should refine this file in stage 2.",
    subjects,
    question_topics: questionTopics,
  };
}

const generatedAt = new Date().toISOString();
const [packageInfo, datastoreResult] = await Promise.all([
  fetchJson(PACKAGE_API),
  fetchJson(DATASTORE_API),
]);

const questions = datastoreResult.records
  .map(parseRecord)
  .filter(Boolean)
  .sort((a, b) => Number(a.id) - Number(b.id));

const categories = [...new Set(questions.map((question) => question.category))].sort(
  (a, b) => a.localeCompare(b, "he"),
);

for (const question of questions) {
  const assignment = assignTopic(question);
  question.subject_id = assignment.subject_id;
  question.subtopic_id = assignment.subtopic_id;
}

const questionsOut = {
  version: 1,
  generated_at: generatedAt,
  source_id: SOURCE_ID,
  license_class: "B",
  canonical_id_format: "numeric string without leading zeroes",
  categories,
  question_count: questions.length,
  image_count: questions.filter((question) => question.image_url).length,
  localized_image_count: questions.filter((question) => question.image).length,
  questions,
};

const sourcesOut = buildSources(packageInfo, datastoreResult, generatedAt);
const topicMapOut = buildTopicMap(questions, generatedAt);

fs.mkdirSync(outDir, { recursive: true });
fs.writeFileSync(
  path.join(outDir, "questions.json"),
  JSON.stringify(questionsOut, null, 2) + "\n",
  "utf8",
);
fs.writeFileSync(
  path.join(outDir, "sources.json"),
  JSON.stringify(sourcesOut, null, 2) + "\n",
  "utf8",
);
fs.writeFileSync(
  path.join(outDir, "topic_map.json"),
  JSON.stringify(topicMapOut, null, 2) + "\n",
  "utf8",
);

const counts = Object.fromEntries(
  topicMapOut.subjects.map((subject) => [subject.title, subject.question_count]),
);

console.log(
  [
    `Wrote ${questions.length} class-B questions to data/content/questions.json`,
    `Registered ${sourcesOut.sources.length} sources in data/content/sources.json`,
    `Mapped questions into ${topicMapOut.subjects.length} subjects in data/content/topic_map.json`,
    `Subject counts: ${JSON.stringify(counts)}`,
  ].join("\n"),
);
