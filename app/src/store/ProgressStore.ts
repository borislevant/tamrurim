import type {
  AnswerEvent,
  ExamAttempt,
  ManualLessonProgress,
  SignState,
  UserStats,
} from "@/data/types";

// Single data-layer interface (SPEC §6). Phase 1 uses the localStorage adapter;
// Phase 3 will add a Supabase adapter behind this same interface so UI code
// never changes.
export interface ProgressStore {
  getSignStates(): Promise<Record<string, SignState>>;
  upsertSignState(state: SignState): Promise<void>;
  recordAnswer(event: AnswerEvent): Promise<void>; // append-only
  getAnswerEvents(): Promise<AnswerEvent[]>; // raw events for charts

  // Theory-question progress (adaptive scheduling keyed by question id). Uses
  // the same SignState shape (with `signId` carrying the question id) so the
  // SM-2 scheduler works unchanged across signs and questions.
  getQuestionStates(): Promise<Record<string, SignState>>;
  upsertQuestionState(state: SignState): Promise<void>;
  recordQuestionAnswer(event: AnswerEvent): Promise<void>; // append-only
  getQuestionAnswerEvents(): Promise<AnswerEvent[]>;

  getManualLessonProgress(): Promise<Record<string, ManualLessonProgress>>;
  upsertManualLessonProgress(progress: ManualLessonProgress): Promise<void>;

  getExamAttempts(): Promise<ExamAttempt[]>;
  saveExamAttempt(attempt: ExamAttempt): Promise<void>;
  getStats(): Promise<UserStats>;
}

export function emptySignState(signId: string): SignState {
  return {
    signId,
    correctStreak: 0,
    totalSeen: 0,
    totalCorrect: 0,
    lastSeen: null,
    dueAt: null,
    ease: 2.5,
    known: false,
  };
}
