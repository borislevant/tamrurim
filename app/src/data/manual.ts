import rawIndex from "../../data/content/published_lessons/index.json";

export interface ManualCitation {
  text: string;
  source_ids: string[];
}

export interface ManualRelatedSign {
  sign_id: string;
  name: string;
  source_ids: string[];
}

export interface ManualClaim extends ManualCitation {
  type: string;
  needs_source?: boolean;
}

export interface ManualOfficialQuestion {
  id: string;
  official_id: string;
  category: string;
  question: string;
  answers: string[];
  correct_answer: string;
  correct_answer_index: number;
  image: string | null;
  image_id: string | null;
  keywords: string[];
}

export interface ManualSourceRef {
  source_id: string;
  parent_source_id: string | null;
  title: string;
  section: string | null;
  section_title: string;
  chapter: string;
  url: string | null;
  source_status: string | null;
  claim_types: string[];
  text_excerpt: string;
}

export type ManualVisualFamily =
  | "interactive_junction"
  | "lane_change"
  | "parking_distance"
  | "sign_priority"
  | "speed_risk"
  | "traffic_lights"
  | "overtaking"
  | "railway_crossing"
  | "vehicle_lights"
  | "decision_flow"
  | "generic_sequence";

export interface ManualVisualSpec {
  type?: string;
  visual_family?: ManualVisualFamily;
  scenario?: string;
  task?: string;
  objects?: unknown[];
  animation_steps?: unknown[];
  [key: string]: unknown;
}

export interface ManualLessonMeta {
  lesson_id: string;
  title: string;
  subject: string;
  subject_id: string | null;
  subtopic_id: string | null;
  mdx_path: string;
  json_path: string;
  official_question_count: number;
  source_count: number;
  visual_type: string | null;
  visual_family: ManualVisualFamily;
}

export interface ManualLessonNeighbors {
  previous: ManualLessonMeta | null;
  next: ManualLessonMeta | null;
  currentIndex: number;
  total: number;
}

export interface ManualSubject {
  subject: string;
  lesson_count: number;
  lessons: ManualLessonMeta[];
}

export interface ManualIndex {
  version: number;
  generated_at: string;
  lesson_count: number;
  subject_count: number;
  subjects: ManualSubject[];
  lessons: ManualLessonMeta[];
}

export interface ManualLesson {
  version: number;
  lesson_id: string;
  title: string;
  subject: string;
  subject_id: string | null;
  subtopic_id: string | null;
  exported_at: string;
  generated_at: string | null;
  generation_model: string | null;
  source_chunk_ids: string[];
  used_source_ids: string[];
  official_question_ids: string[];
  goal: string;
  plain_explanation: ManualCitation[];
  must_remember_rules: ManualCitation[];
  decision_steps: ManualCitation[];
  example_scenario: ManualCitation;
  common_trap: ManualCitation;
  related_signs: ManualRelatedSign[];
  claims: ManualClaim[];
  visual_family: ManualVisualFamily;
  visual_spec: ManualVisualSpec;
  official_questions: ManualOfficialQuestion[];
  source_refs: ManualSourceRef[];
}

const lessonModules = import.meta.glob("../../data/content/published_lessons/json/*.json", {
  import: "default",
}) as Record<string, () => Promise<ManualLesson>>;

export const MANUAL_INDEX = rawIndex as ManualIndex;

const lessonMetaById = new Map(
  MANUAL_INDEX.lessons.map((lesson) => [lesson.lesson_id, lesson]),
);

const lessonLoaderById = new Map(
  Object.entries(lessonModules).map(([path, loader]) => {
    const fileName = path.split("/").pop() ?? "";
    return [fileName.replace(/\.json$/, ""), loader] as const;
  }),
);

export const MANUAL_SUBJECTS: ManualSubject[] = MANUAL_INDEX.subjects;

export function getManualLessonMeta(id: string): ManualLessonMeta | undefined {
  return lessonMetaById.get(id);
}

export function getManualLessonNeighbors(id: string): ManualLessonNeighbors {
  const currentIndex = MANUAL_INDEX.lessons.findIndex((lesson) => lesson.lesson_id === id);
  return {
    previous: currentIndex > 0 ? MANUAL_INDEX.lessons[currentIndex - 1] : null,
    next:
      currentIndex >= 0 && currentIndex < MANUAL_INDEX.lessons.length - 1
        ? MANUAL_INDEX.lessons[currentIndex + 1]
        : null,
    currentIndex,
    total: MANUAL_INDEX.lessons.length,
  };
}

export async function loadManualLesson(id: string): Promise<ManualLesson | undefined> {
  const loader = lessonLoaderById.get(id);
  if (!loader) return undefined;
  return loader();
}
