// Stage 3: cluster official theory questions into lesson-sized groups.
//
// Layer 1: curated rule-based lesson seeds (exact Hebrew keywords/phrases).
// Layer 2: vector-similarity assignment for questions that did not hit a rule
// strongly enough. This implementation uses local TF-IDF vectors so it can run
// without paid API keys; the output schema keeps the method explicit and can be
// swapped to commercial embeddings later.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const appRoot = path.resolve(here, "..");
const contentDir = path.join(appRoot, "data", "content");

const questionsPath = path.join(contentDir, "questions.json");
const topicMapPath = path.join(contentDir, "topic_map.json");
const outPath = path.join(contentDir, "lesson_clusters.json");

const questionsFile = JSON.parse(fs.readFileSync(questionsPath, "utf8"));
const topicMap = JSON.parse(fs.readFileSync(topicMapPath, "utf8"));

const SUBJECT_TITLES = Object.fromEntries(
  topicMap.subjects.map((subject) => [subject.id, subject.title]),
);

const LESSONS = [
  // 1. רישוי, אחריות ומסמכים
  lesson("license-eligibility-and-classes", "licensing_responsibility_documents", "license_eligibility_and_classes", "זכאות לרישיון ודרגות רישיון", [
    "רישיון נהיגה",
    "דרגה",
    "סוג רכב",
    "בקשה",
    "בדיקות",
    "בחינות",
    "תנאים",
  ]),
  lesson("class-b-license", "licensing_responsibility_documents", "license_eligibility_and_classes", "רישיון דרגה B ומה מותר לנהוג", [
    "דרגה B",
    "רישיון מדרגה B",
    "רכב פרטי",
    "מסחרי",
    "3,500",
    "עד 8 נוסעים",
  ]),
  lesson("new-driver-rules", "licensing_responsibility_documents", "new_driver_and_accompanied_driving", "נהג חדש", [
    "נהג חדש",
    "נוהג חדש",
    "תווית",
    "לא יחודש",
    "עבירות",
  ]),
  lesson("accompanied-driving", "licensing_responsibility_documents", "new_driver_and_accompanied_driving", "נהיגה עם מלווה", [
    "מלווה",
    "ליווי",
    "24 שנים",
    "30 שנים",
    "שלוש שנים",
    "חמש שנים",
  ]),
  lesson("young-driver-passenger-limit", "licensing_responsibility_documents", "new_driver_and_accompanied_driving", "הגבלת נוסעים לנהג צעיר", [
    "שני נוסעים",
    "מעל שני נוסעים",
    "21 שנים",
    "נוסעים בלי מלווה",
  ]),
  lesson("documents-insurance-vehicle-license", "licensing_responsibility_documents", "documents_insurance_and_vehicle_license", "מסמכים, ביטוח ורישיון רכב", [
    "תעודות",
    "רישיון רכב",
    "ביטוח",
    "תעודת ביטוח",
    "להציג",
    "שוטר",
    "החזקת",
  ]),
  lesson("owner-responsibility", "licensing_responsibility_documents", "owner_responsibility", "אחריות בעל הרכב", [
    "בעל רכב",
    "בעל הרכב",
    "שליטה ברכב",
    "להרשות",
    "הרשה",
    "מי נהג",
  ]),
  lesson("medical-fitness-reporting", "licensing_responsibility_documents", "medical_fitness_and_reporting", "כשירות רפואית וחובת דיווח", [
    "בריאות",
    "רפואי",
    "מחלה",
    "בדיקה רפואית",
    "מצב בריאות",
    "הודעה",
  ]),
  lesson("disqualification-fines-points", "licensing_responsibility_documents", "disqualification_fines_and_points", "פסילה, קנסות ושיטת הניקוד", [
    "פסילה",
    "קצין משטרה",
    "בית המשפט",
    "נקודות",
    "שיטת הניקוד",
    "קנסות",
    "השתלמות",
  ]),

  // 2. חוקי הדרך והתנהגות בתנועה
  lesson("road-language-basic-definitions", "road_rules_behavior", "road_language_and_definitions", "שפת הדרך והגדרות בסיס", [
    "הגדרת",
    "דרך עירונית",
    "דרך מהירה",
    "כביש",
    "נתיב",
    "שול הדרך",
    "מדרכה",
    "שטח הפרדה",
    "קו עצירה",
  ]),
  lesson("general-road-user-duty", "road_rules_behavior", "general_road_behavior", "חובת עובר דרך והתנהגות כללית", [
    "עובר דרך",
    "חוקי התנועה",
    "לציית",
    "מסכן",
    "שליטה ברכב",
    "נהיגה בזהירות",
  ]),
  lesson("obedience-hierarchy", "road_rules_behavior", "obedience_hierarchy", "מדרג הציות בדרך", [
    "ציות",
    "שוטר",
    "רמזור",
    "תמרור",
    "סימון",
    "פקח",
    "הוראות",
  ]),
  lesson("right-side-lane-discipline", "road_rules_behavior", "lanes_and_positioning", "נסיעה בצד ימין ושימוש בנתיבים", [
    "צד ימין",
    "ימני",
    "נתיב",
    "הנתיב",
    "כביש חד",
    "כביש דו",
    "דרך מחולקת",
  ]),
  lesson("speed-limits", "road_rules_behavior", "speed_and_slowing", "מהירות מותרת", [
    "מהירות",
    "קמ\"ש",
    "מהירות מרבית",
    "המהירות המותרת",
    "טבלת מהירויות",
  ]),
  lesson("reasonable-speed-and-slowing", "road_rules_behavior", "speed_and_slowing", "מהירות סבירה והאטה", [
    "מהירות סבירה",
    "האטה",
    "להאט",
    "להאט את",
    "בלימת פתע",
    "סכנה",
  ]),
  lesson("following-distance", "road_rules_behavior", "speed_and_slowing", "ריווח ושמירת מרחק", [
    "ריווח",
    "שמירת מרחק",
    "מרחק",
    "שנייה אחת",
    "רכב שלפנים",
  ]),
  lesson("signaling", "road_rules_behavior", "turns_lane_changes_and_reversing", "איתות ומתן אות", [
    "איתות",
    "אות",
    "מחוון כיוון",
    "אור בלימה",
    "צופר",
    "סימון ביד",
  ]),
  lesson("lane-change-and-deviation", "road_rules_behavior", "turns_lane_changes_and_reversing", "סטייה מנתיב", [
    "סטייה",
    "לסטות",
    "שינוי נתיב",
    "נתיב נסיעה",
    "מראה",
  ]),
  lesson("turning-right", "road_rules_behavior", "turns_lane_changes_and_reversing", "פנייה ימינה", [
    "פנייה ימינה",
    "לפנות ימינה",
    "ימינה",
  ]),
  lesson("turning-left", "road_rules_behavior", "turns_lane_changes_and_reversing", "פנייה שמאלה", [
    "פנייה שמאלה",
    "לפנות שמאלה",
    "לפנות פנייה שמאלה",
    "פונים שמאלה",
    "יפנה נהג שמאלה",
    "פונה שמאלה",
    "כיצד יש לפנות שמאלה",
    "שמאלה",
    "חד סטרי",
    "דו סטרי",
  ]),
  lesson("u-turn-and-reversing", "road_rules_behavior", "turns_lane_changes_and_reversing", "פניית פרסה ונסיעה לאחור", [
    "פרסה",
    "נסיעה לאחור",
    "לאחור",
    "להסתובב",
  ]),
  lesson("narrow-road-and-hill-meeting", "road_rules_behavior", "lanes_and_positioning", "פגישה בדרך צרה ובדרך תלולה", [
    "דרך צרה",
    "דרך תלולה",
    "פגישה",
    "היורד",
    "העולה",
  ]),
  lesson("overtaking-rules", "road_rules_behavior", "overtaking_and_passing", "עקיפה ומעבר על פני רכב", [
    "עקיפה",
    "לעקוף",
    "נעקף",
    "רכב עוקף",
    "משמאל",
  ]),
  lesson("overtaking-forbidden", "road_rules_behavior", "overtaking_and_passing", "מתי אסור לעקוף", [
    "אסור לעקוף",
    "קו הפרדה רצוף",
    "ראות לקויה",
    "מעבר חצייה",
    "לפני צומת",
    "מסילת ברזל",
  ]),
  lesson("right-of-way-general", "road_rules_behavior", "right_of_way_and_intersections", "זכות קדימה בצומת", [
    "זכות קדימה",
    "מתן זכות קדימה",
    "צומת",
    "מימין",
    "רכב הבא",
    "סדר הכניסה",
    "מי חייב לתת",
    "להיכנס ראשון",
    "ראשון אל הצומת",
  ]),
  lesson("stop-and-yield-intersections", "road_rules_behavior", "right_of_way_and_intersections", "תמרור עצור ותן זכות קדימה בצומת", [
    "עצור",
    "תן זכות קדימה",
    "קו עצירה",
    "לפני הצומת",
  ]),
  lesson("do-not-enter-blocked-intersection", "road_rules_behavior", "right_of_way_and_intersections", "כניסה לצומת חסום", [
    "אסור להיכנס",
    "צומת חסום",
    "להפריע לתנועה",
    "רמזור מרשה",
  ]),
  lesson("pedestrian-crossings", "road_rules_behavior", "pedestrians_and_crosswalks", "הולכי רגל ומעברי חצייה", [
    "הולך רגל",
    "הולכי רגל",
    "מעבר חצייה",
    "חצייה",
    "מדרכה",
  ]),
  lesson("parking-stopping-general", "road_rules_behavior", "parking_stopping_and_standing", "חניה, עצירה ועמידה", [
    "חניה",
    "חנייה",
    "עצירה",
    "עמידה",
    "להחנות",
    "מותר לחנות",
  ]),
  lesson("parking-forbidden-distances", "road_rules_behavior", "parking_stopping_and_standing", "מקומות ומרחקים שאסור לחנות בהם", [
    "12 מטר",
    "20 מטר",
    "תחנת אוטובוס",
    "צומת",
    "מעבר חצייה",
    "גשר",
    "מנהרה",
  ]),
  lesson("railway-crossings", "road_rules_behavior", "railway_crossings", "מפגש מסילת ברזל", [
    "מסילת ברזל",
    "רכבת",
    "מפגש מסילה",
    "מחסום",
    "לפני מסילת",
  ]),
  lesson("emergency-vehicles", "road_rules_behavior", "emergency_vehicles", "רכב ביטחון", [
    "רכב ביטחון",
    "אמבולנס",
    "משטרה",
    "כיבוי",
    "סירנה",
    "אור מהבהב",
  ]),
  lesson("passengers-cargo-towing", "road_rules_behavior", "passengers_cargo_and_towing", "נוסעים, מטען וגרירה", [
    "נוסעים",
    "מטען",
    "הובלת מטען",
    "גרירה",
    "גרור",
    "דלתות",
    "גוף כולו",
  ]),

  // 3. תמרורים, רמזורים וסימוני דרך
  lesson("sign-groups-and-hierarchy", "signs_lights_markings", "sign_groups_and_meanings", "קבוצות תמרורים ומשמעותן", [
    "קבוצת",
    "צורתם",
    "צורתם המיוחדת",
    "לוח התמרורים",
    "קבוצות",
    "צבע",
    "סדר הציות",
  ]),
  lesson("warning-signs", "signs_lights_markings", "sign_groups_and_meanings", "תמרורי אזהרה", [
    "אזהרה",
    "מזהיר",
    "סכנה",
    "עקומה",
    "כביש משובש",
    "התמזגות",
  ]),
  lesson("priority-signs", "signs_lights_markings", "priority_signs", "תמרורי זכות קדימה", [
    "זכות קדימה",
    "עצור",
    "תמרור 301",
    "תמרור 302",
    "חובת עצירה",
  ]),
  lesson("prohibition-signs", "signs_lights_markings", "sign_groups_and_meanings", "תמרורי איסור והגבלה", [
    "אסור",
    "אסורה",
    "אוסר",
    "איסור",
    "הגבלת",
    "אין כניסה",
    "הכניסה אסורה",
    "עצירה",
    "חנייה",
    "מהירות גבוהה",
  ]),
  lesson("mandatory-signs", "signs_lights_markings", "sign_groups_and_meanings", "תמרורי הוריה", [
    "חובה",
    "חייב",
    "סע",
    "עבור",
    "כיוון נסיעה",
    "הוריה",
  ]),
  lesson("info-guidance-signs", "signs_lights_markings", "sign_groups_and_meanings", "תמרורי מודיעין והדרכה", [
    "מודיע",
    "מודיעין",
    "הדרכה",
    "תחנה",
    "תחנת",
    "חניון",
    "קצה",
    "התחלת",
    "כביש ללא מוצא",
  ]),
  lesson("public-transport-signs", "signs_lights_markings", "work_zone_and_public_transport_signs", "תמרורי תחבורה ציבורית", [
    "תחבורה ציבורית",
    "אוטובוס",
    "מונית",
    "תחנת מוניות",
    "נתיב תחבורה ציבורית",
    "רכבת קלה",
  ]),
  lesson("work-zone-signs", "signs_lights_markings", "work_zone_and_public_transport_signs", "תמרורים באתר עבודה", [
    "עבודות",
    "אתר עבודה",
    "פנס עבודות",
    "מחסום",
  ]),
  lesson("traffic-lights", "signs_lights_markings", "traffic_lights", "רמזורים", [
    "רמזור",
    "אור אדום",
    "אור ירוק",
    "אור צהוב",
    "מהבהב",
    "חץ",
  ]),
  lesson("road-markings", "signs_lights_markings", "road_markings", "סימוני דרך", [
    "סימון",
    "סימוני",
    "קו הפרדה",
    "קו עצירה",
    "חצים",
    "פס לבן",
    "אבני שפה",
  ]),

  // 4. בטיחות ונהיגה מונעת
  lesson("reaction-and-stopping-distance", "safety_defensive_driving", "reaction_distance_and_stopping", "זמן תגובה ומרחק עצירה", [
    "זמן תגובה",
    "מרחק עצירה",
    "מרחק בלימה",
    "בלימה",
    "בלימת פתע",
    "מרחק",
  ]),
  lesson("speed-risk-defensive-driving", "safety_defensive_driving", "speed_risk_and_defensive_driving", "מהירות, סיכון ונהיגה מונעת", [
    "סיכון",
    "נהיגה מונעת",
    "תאונה",
    "מהירות",
    "מסוכנת",
  ]),
  lesson("distraction-phone", "safety_defensive_driving", "distraction_phone_and_attention", "הסחות דעת וטלפון", [
    "טלפון",
    "נייד",
    "מסך",
    "מערכת בידור",
    "הסחת דעת",
  ]),
  lesson("alcohol-drugs-medication", "safety_defensive_driving", "alcohol_drugs_and_medication", "אלכוהול, סמים ותרופות", [
    "שכרות",
    "אלכוהול",
    "סמים",
    "תרופות",
    "בדיקת נשיפה",
    "בדיקת שכרות",
    "סירוב",
  ]),
  lesson("fatigue-fitness-to-drive", "safety_defensive_driving", "fatigue_health_and_fitness_to_drive", "עייפות וכשירות לנהיגה", [
    "עייפות",
    "חולשה",
    "מצב נפשי",
    "כשירות",
    "שליטה ברכב",
  ]),
  lesson("night-weather-visibility", "safety_defensive_driving", "night_weather_and_visibility", "לילה, מזג אוויר וראות", [
    "לילה",
    "גשם",
    "ערפל",
    "ראות",
    "סינוור",
    "כביש רטוב",
    "שמשה",
  ]),
  lesson("vulnerable-road-users", "safety_defensive_driving", "vulnerable_road_users", "משתמשי דרך פגיעים", [
    "ילדים",
    "הולכי רגל",
    "רוכב אופניים",
    "אופניים",
    "קורקינט",
    "עגלת ילדים",
  ]),
  lesson("seatbelts-child-restraints", "safety_defensive_driving", "seatbelts_and_child_restraints", "חגורות בטיחות ומושבי ילדים", [
    "חגורת בטיחות",
    "חגורות",
    "מושב מגביה",
    "ילד",
    "פעוט",
    "מושב בטיחות",
  ]),
  lesson("accident-duties", "safety_defensive_driving", "accident_duties", "תאונת דרכים וחובות הנהג", [
    "תאונת דרכים",
    "נפגע",
    "נזק",
    "הריגה",
    "פרטים",
    "עזרה",
  ]),

  // 5. הכרת הרכב ותפעול בטוח
  lesson("vehicle-control-visibility", "vehicle_safe_operation", "vehicle_control_and_visibility", "שליטה ברכב, מראות וראות", [
    "הגה",
    "כידון",
    "מראות",
    "שדה ראייה",
    "שליטה",
    "שמשה",
  ]),
  lesson("brakes", "vehicle_safe_operation", "brakes", "בלמים ונורות אזהרה", [
    "בלמים",
    "בלם",
    "נורת בלמים",
    "מערכת בלמים",
    "בלמי שירות",
    "בלם עזר",
  ]),
  lesson("tires-grip", "vehicle_safe_operation", "tires_and_grip", "צמיגים ואחיזת כביש", [
    "צמיג",
    "צמיגים",
    "חריצי הצמיג",
    "לחץ אוויר",
    "אחיזה",
    "גלגל",
  ]),
  lesson("vehicle-lights-lamps", "vehicle_safe_operation", "lights_and_lamps", "אורות ופנסים ברכב", [
    "אורות",
    "פנס",
    "פנסים",
    "אור דרך",
    "אור מעבר",
    "ערפל",
    "אור בלימה",
  ]),
  lesson("warning-lights-dashboard", "vehicle_safe_operation", "maintenance_test_and_vehicle_condition", "נורות אזהרה ומחוונים", [
    "נורת אזהרה",
    "נורת בקרה",
    "מחוון",
    "לוח מחוונים",
    "אור גבוה",
  ]),
  lesson("mandatory-equipment-breakdowns", "vehicle_safe_operation", "vehicle_equipment_and_breakdowns", "ציוד חובה ותקלות בדרך", [
    "אפוד זוהר",
    "גלגל חילוף",
    "מגבה",
    "תקלה",
    "התקלקל",
    "מטפה",
    "משולש",
  ]),
  lesson("vehicle-safety-systems", "vehicle_safe_operation", "maintenance_test_and_vehicle_condition", "מערכות בטיחות ברכב", [
    "בקרת יציבות",
    "ESP",
    "אי-אס-פי",
    "כריות אוויר",
    "חגורות הבטיחות",
    "משענות הראש",
    "התנגשות",
    "החלקה",
  ]),
  lesson("vehicle-test-roadworthiness", "vehicle_safe_operation", "maintenance_test_and_vehicle_condition", "טסט, תחזוקה ומצב הרכב", [
    "מבחן רישוי",
    "טסט",
    "ליקויים",
    "תחזוקה",
    "מצב הרכב",
    "רכב מיושן",
    "אי שימוש",
  ]),
  lesson("engine-fuel-transmission", "vehicle_safe_operation", "maintenance_test_and_vehicle_condition", "מנוע, דלק ותיבת הילוכים", [
    "דלק",
    "צריכת דלק",
    "תדלוק",
    "מילוי דלק",
    "מנוע",
    "שמן",
    "מד חום",
    "תיבת הילוכים",
    "הילוכים",
    "היברידי",
    "אש",
    "מטפה",
  ]),
  lesson("special-vehicles", "vehicle_safe_operation", "special_vehicles", "כלי רכב מיוחדים", [
    "טרקטורון",
    "טרקטור",
    "מכונה ניידת",
    "רכב איטי",
    "זוטובוס",
    "רכב שטח",
  ]),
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
  "הרכב",
  "רכב",
  "נהג",
  "נוהג",
  "חייב",
  "מותר",
  "אסור",
  "רשאי",
  "התמרור",
  "תמרור",
  "בדרך",
  "בכביש",
]);

function lesson(lesson_id, subject_id, subtopic_id, title, keywords) {
  return {
    lesson_id,
    subject_id,
    subject: SUBJECT_TITLES[subject_id] ?? subject_id,
    subtopic_id,
    title,
    seed_keywords: keywords,
  };
}

function normalizeText(value) {
  return String(value ?? "")
    .replace(/&quot;/g, '"')
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/[־–—]/g, "-")
    .replace(/\s+/g, " ")
    .trim();
}

function questionText(question) {
  return normalizeText(
    [
      question.category,
      question.question,
      question.answers.join(" "),
      question.correct_answer,
      question.keywords.join(" "),
    ].join(" "),
  );
}

function keywordOccurrences(haystack, needle) {
  const escaped = needle.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return [...haystack.matchAll(new RegExp(escaped, "g"))].length;
}

function candidateLessons(question) {
  if (question.category === "תמרורים") {
    return LESSONS.filter((lesson) => lesson.subject_id === "signs_lights_markings");
  }
  if (question.category === "הכרת הרכב") {
    return LESSONS.filter((lesson) => lesson.subject_id === "vehicle_safe_operation");
  }
  if (question.category === "בטיחות") {
    return LESSONS.filter((lesson) =>
      ["safety_defensive_driving", "vehicle_safe_operation", "road_rules_behavior"].includes(
        lesson.subject_id,
      ),
    );
  }
  return LESSONS;
}

function scoreRule(question, lesson) {
  const text = questionText(question);
  let score = 0;

  if (question.subject_id === lesson.subject_id) score += 2;
  if (question.subtopic_id === lesson.subtopic_id) score += 5;

  for (const keyword of lesson.seed_keywords) {
    const count = keywordOccurrences(text, keyword);
    if (!count) continue;
    score += count * (keyword.includes(" ") ? 8 : 4);
  }

  return score;
}

function bestRuleAssignment(question) {
  let best = null;
  for (const lesson of candidateLessons(question)) {
    const score = scoreRule(question, lesson);
    if (!best || score > best.score) best = { lesson, score };
  }
  return best;
}

function tokenize(text) {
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

function buildTfIdfVectors(documents) {
  const docCounts = documents.map((doc) => termCounts(tokenize(doc.text)));
  const documentFrequency = new Map();

  for (const counts of docCounts) {
    for (const token of counts.keys()) {
      documentFrequency.set(token, (documentFrequency.get(token) ?? 0) + 1);
    }
  }

  const totalDocs = documents.length;
  const vectors = new Map();
  for (let i = 0; i < documents.length; i += 1) {
    const counts = docCounts[i];
    const vector = new Map();
    let norm = 0;

    for (const [token, count] of counts.entries()) {
      const idf = Math.log((1 + totalDocs) / (1 + (documentFrequency.get(token) ?? 0))) + 1;
      const value = (1 + Math.log(count)) * idf;
      vector.set(token, value);
      norm += value * value;
    }

    vectors.set(documents[i].id, { values: vector, norm: Math.sqrt(norm) || 1 });
  }

  return vectors;
}

function cosine(a, b) {
  let dot = 0;
  const [small, large] = a.values.size < b.values.size ? [a.values, b.values] : [b.values, a.values];
  for (const [token, value] of small.entries()) {
    dot += value * (large.get(token) ?? 0);
  }
  return dot / (a.norm * b.norm);
}

function buildCentroid(vectors, ids, fallbackVector) {
  const values = new Map();
  let used = 0;

  for (const id of ids) {
    const vector = vectors.get(id);
    if (!vector) continue;
    used += 1;
    for (const [token, value] of vector.values.entries()) {
      values.set(token, (values.get(token) ?? 0) + value);
    }
  }

  if (!used && fallbackVector) {
    for (const [token, value] of fallbackVector.values.entries()) {
      values.set(token, value);
    }
    used = 1;
  }

  for (const token of values.keys()) values.set(token, values.get(token) / used);
  let norm = 0;
  for (const value of values.values()) norm += value * value;

  return { values, norm: Math.sqrt(norm) || 1 };
}

function topKeywords(questions, seedKeywords) {
  const counts = new Map();
  for (const keyword of seedKeywords) counts.set(keyword, (counts.get(keyword) ?? 0) + 20);
  for (const question of questions) {
    for (const keyword of question.keywords) {
      if (HEBREW_STOPWORDS.has(keyword)) continue;
      counts.set(keyword, (counts.get(keyword) ?? 0) + 1);
    }
    for (const token of tokenize(question.question)) {
      counts.set(token, (counts.get(token) ?? 0) + 1);
    }
  }
  return [...counts.entries()]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], "he"))
    .slice(0, 12)
    .map(([keyword]) => keyword);
}

const questions = questionsFile.questions;
const assignments = new Map();
const weakQuestions = [];
const RULE_THRESHOLD = 10;

for (const question of questions) {
  const best = bestRuleAssignment(question);
  if (best && best.score >= RULE_THRESHOLD) {
    assignments.set(question.id, {
      lesson_id: best.lesson.lesson_id,
      method: "rule",
      score: Number(best.score.toFixed(4)),
    });
  } else {
    weakQuestions.push(question);
  }
}

const docs = [
  ...questions.map((question) => ({
    id: `q:${question.id}`,
    text: questionText(question),
  })),
  ...LESSONS.map((lesson) => ({
    id: `lesson:${lesson.lesson_id}`,
    text: [lesson.title, lesson.seed_keywords.join(" ")].join(" "),
  })),
];
const vectors = buildTfIdfVectors(docs);

const questionIdsByLesson = new Map(LESSONS.map((lesson) => [lesson.lesson_id, []]));
for (const [questionId, assignment] of assignments.entries()) {
  questionIdsByLesson.get(assignment.lesson_id)?.push(`q:${questionId}`);
}

const centroids = new Map(
  LESSONS.map((lesson) => [
    lesson.lesson_id,
    buildCentroid(
      vectors,
      questionIdsByLesson.get(lesson.lesson_id) ?? [],
      vectors.get(`lesson:${lesson.lesson_id}`),
    ),
  ]),
);

for (const question of weakQuestions) {
  const qVector = vectors.get(`q:${question.id}`);
  let best = null;

  for (const lesson of candidateLessons(question)) {
    const similarity = cosine(qVector, centroids.get(lesson.lesson_id));
    const subtopicBoost = question.subtopic_id === lesson.subtopic_id ? 0.06 : 0;
    const subjectBoost = question.subject_id === lesson.subject_id ? 0.03 : 0;
    const score = similarity + subtopicBoost + subjectBoost;
    if (!best || score > best.score) best = { lesson, score, similarity };
  }

  assignments.set(question.id, {
    lesson_id: best.lesson.lesson_id,
    method: "tfidf_similarity",
    score: Number(best.score.toFixed(4)),
    similarity: Number(best.similarity.toFixed(4)),
  });
}

const assignmentsByLesson = new Map(LESSONS.map((lesson) => [lesson.lesson_id, []]));
for (const question of questions) {
  const assignment = assignments.get(question.id);
  assignmentsByLesson.get(assignment.lesson_id)?.push({
    question,
    assignment,
  });
}

const lessonsOut = LESSONS.map((lesson) => {
  const assigned = assignmentsByLesson.get(lesson.lesson_id) ?? [];
  const assignedQuestions = assigned.map((item) => item.question);
  const methodCounts = assigned.reduce((acc, item) => {
    acc[item.assignment.method] = (acc[item.assignment.method] ?? 0) + 1;
    return acc;
  }, {});

  return {
    lesson_id: lesson.lesson_id,
    subject: lesson.subject,
    subject_id: lesson.subject_id,
    subtopic_id: lesson.subtopic_id,
    title: lesson.title,
    question_ids: assignedQuestions.map((question) => question.id),
    question_count: assignedQuestions.length,
    keywords: topKeywords(assignedQuestions, lesson.seed_keywords),
    seed_keywords: lesson.seed_keywords,
    assignment_methods: methodCounts,
  };
}).filter((lesson) => lesson.question_count > 0);

const assignmentMethods = {};
for (const assignment of assignments.values()) {
  assignmentMethods[assignment.method] = (assignmentMethods[assignment.method] ?? 0) + 1;
}

const out = {
  version: 1,
  generated_at: new Date().toISOString(),
  input_files: {
    questions: "data/content/questions.json",
    topic_map: "data/content/topic_map.json",
  },
  method: {
    layer_1: "curated Hebrew keyword rules",
    layer_2:
      "local TF-IDF vector similarity for weak rule matches; replaceable with commercial embedding vectors in a later run",
    rule_threshold: RULE_THRESHOLD,
  },
  question_count: questions.length,
  assigned_question_count: assignments.size,
  lesson_count: lessonsOut.length,
  assignment_methods: assignmentMethods,
  lessons: lessonsOut,
  question_lessons: Object.fromEntries(
    [...assignments.entries()].sort((a, b) => Number(a[0]) - Number(b[0])),
  ),
};

fs.writeFileSync(outPath, JSON.stringify(out, null, 2) + "\n", "utf8");

const subjectCounts = {};
for (const lesson of lessonsOut) {
  subjectCounts[lesson.subject] = (subjectCounts[lesson.subject] ?? 0) + lesson.question_count;
}

console.log(
  [
    `Wrote ${lessonsOut.length} lesson clusters to data/content/lesson_clusters.json`,
    `Assigned ${assignments.size}/${questions.length} questions`,
    `Assignment methods: ${JSON.stringify(assignmentMethods)}`,
    `Subject counts: ${JSON.stringify(subjectCounts)}`,
  ].join("\n"),
);
