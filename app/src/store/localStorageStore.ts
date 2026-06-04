import { SIGNS } from "@/data/signs";
import type {
  AnswerEvent,
  ExamAttempt,
  ManualLessonProgress,
  SignState,
  UserStats,
} from "@/data/types";
import { type ProgressStore } from "./ProgressStore";

const KEYS = {
  signStates: "tamrurim.signStates",
  answers: "tamrurim.answers",
  exams: "tamrurim.examAttempts",
  questionStates: "tamrurim.questionStates",
  questionAnswers: "tamrurim.questionAnswers",
  manualLessonProgress: "tamrurim.manualLessonProgress",
} as const;

// A sign counts as "mastered" once flagged known or answered correctly 3x in a row.
export const MASTERY_STREAK = 3;

function read<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function write(key: string, value: unknown): void {
  localStorage.setItem(key, JSON.stringify(value));
}

function startOfDay(ms: number): number {
  const d = new Date(ms);
  d.setHours(0, 0, 0, 0);
  return d.getTime();
}

const DAY = 24 * 60 * 60 * 1000;

export class LocalStorageProgressStore implements ProgressStore {
  async getSignStates(): Promise<Record<string, SignState>> {
    return read<Record<string, SignState>>(KEYS.signStates, {});
  }

  async upsertSignState(state: SignState): Promise<void> {
    const all = await this.getSignStates();
    all[state.signId] = state;
    write(KEYS.signStates, all);
  }

  async recordAnswer(event: AnswerEvent): Promise<void> {
    const all = read<AnswerEvent[]>(KEYS.answers, []);
    all.push(event);
    write(KEYS.answers, all);
  }

  async getAnswerEvents(): Promise<AnswerEvent[]> {
    return read<AnswerEvent[]>(KEYS.answers, []);
  }

  async getQuestionStates(): Promise<Record<string, SignState>> {
    return read<Record<string, SignState>>(KEYS.questionStates, {});
  }

  async upsertQuestionState(state: SignState): Promise<void> {
    const all = await this.getQuestionStates();
    all[state.signId] = state;
    write(KEYS.questionStates, all);
  }

  async recordQuestionAnswer(event: AnswerEvent): Promise<void> {
    const all = read<AnswerEvent[]>(KEYS.questionAnswers, []);
    all.push(event);
    write(KEYS.questionAnswers, all);
  }

  async getQuestionAnswerEvents(): Promise<AnswerEvent[]> {
    return read<AnswerEvent[]>(KEYS.questionAnswers, []);
  }

  async getManualLessonProgress(): Promise<Record<string, ManualLessonProgress>> {
    return read<Record<string, ManualLessonProgress>>(KEYS.manualLessonProgress, {});
  }

  async upsertManualLessonProgress(progress: ManualLessonProgress): Promise<void> {
    const all = await this.getManualLessonProgress();
    all[progress.lessonId] = progress;
    write(KEYS.manualLessonProgress, all);
  }

  async getExamAttempts(): Promise<ExamAttempt[]> {
    return read<ExamAttempt[]>(KEYS.exams, []);
  }

  async saveExamAttempt(attempt: ExamAttempt): Promise<void> {
    const all = await this.getExamAttempts();
    all.push(attempt);
    write(KEYS.exams, all);
  }

  async getStats(): Promise<UserStats> {
    const answers = read<AnswerEvent[]>(KEYS.answers, []);
    const states = await this.getSignStates();

    const answeredTotal = answers.length;
    const correct = answers.filter((a) => a.isCorrect).length;
    const accuracy = answeredTotal ? correct / answeredTotal : 0;

    const today = startOfDay(Date.now());
    const answeredToday = answers.filter(
      (a) => startOfDay(a.createdAt) === today,
    ).length;

    const masteredCount = Object.values(states).filter(
      (s) => s.known || s.correctStreak >= MASTERY_STREAK,
    ).length;

    return {
      accuracy,
      answeredTotal,
      answeredToday,
      streakDays: computeStreak(answers),
      masteredCount,
      totalSigns: SIGNS.length,
    };
  }
}

// Consecutive days (ending today or yesterday) with at least one answer.
function computeStreak(answers: AnswerEvent[]): number {
  if (answers.length === 0) return 0;
  const days = new Set(answers.map((a) => startOfDay(a.createdAt)));
  const today = startOfDay(Date.now());

  let cursor = days.has(today) ? today : today - DAY;
  if (!days.has(cursor)) return 0;

  let streak = 0;
  while (days.has(cursor)) {
    streak += 1;
    cursor -= DAY;
  }
  return streak;
}
