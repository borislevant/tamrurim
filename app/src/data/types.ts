import { z } from "zod";

export const CATEGORY_IDS = [
  "warning",
  "mandatory",
  "priority",
  "prohibition",
  "publicTransport",
  "info",
  "workZone",
] as const;

export type CategoryId = (typeof CATEGORY_IDS)[number];

export const signSchema = z.object({
  id: z.string(),
  category: z.enum(CATEGORY_IDS),
  categoryHe: z.string(),
  image: z.string(),
  name: z.string(),
  meaning: z.string(),
  tags: z.array(z.string()),
  similarTo: z.array(z.string()),
});

export type Sign = z.infer<typeof signSchema>;

export const signsFileSchema = z.object({
  version: z.number(),
  generatedAt: z.string(),
  categories: z.record(z.string()),
  signs: z.array(signSchema),
});

// --- Theory questions (official gov.il pool, category B) ---

export const questionSchema = z.object({
  id: z.string(),
  question: z.string(),
  options: z.array(z.string()).length(4),
  correctIndex: z.number().int().min(0).max(3),
  category: z.string(), // Hebrew topic (חוקי התנועה / תמרורים / בטיחות / הכרת הרכב)
  classes: z.array(z.string()),
  image: z.string().nullable(), // local path (/questions/{id}.jpg) or null
  imageUrl: z.string().nullable().optional(), // original gov.il URL
  imageId: z.string().nullable().optional(),
});

export type TheoryQuestion = z.infer<typeof questionSchema>;

export const questionsFileSchema = z.object({
  version: z.number(),
  generatedAt: z.string(),
  source: z.string(),
  license: z.string(),
  licenseClass: z.string(),
  categories: z.array(z.string()),
  questions: z.array(questionSchema),
});

// --- Progress domain (SPEC §6) ---

export interface SignState {
  signId: string;
  correctStreak: number;
  totalSeen: number;
  totalCorrect: number;
  lastSeen: number | null; // epoch ms
  dueAt: number | null; // epoch ms (used by the Phase 2 scheduler)
  ease: number;
  intervalDays?: number; // SM-2 review interval; defaults to 0 when absent
  known: boolean; // user-flagged "סמן כידוע" in Study
}

export type PracticeMode = "study" | "practice" | "theory" | "exam";

export interface AnswerEvent {
  id: string;
  signId: string; // sign id, or theory-question id for theory/exam answers
  mode: PracticeMode;
  isCorrect: boolean;
  createdAt: number; // epoch ms
}

export interface ExamAttempt {
  id: string;
  score: number;
  total: number;
  passed: boolean;
  durationSec: number;
  breakdown: Record<string, { correct: number; total: number }>;
  createdAt: number;
}

export interface ManualLessonProgress {
  lessonId: string;
  lastViewedAt: number | null;
  completedAt: number | null;
}

export interface UserStats {
  accuracy: number; // 0..1 over all answers
  answeredTotal: number;
  answeredToday: number;
  streakDays: number;
  masteredCount: number;
  totalSigns: number;
}
