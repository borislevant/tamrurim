import type { TheoryQuestion } from "@/data/types";

// Exam simulation (SPEC §4). Pure module: build a fixed exam from the official
// theory-question pool, then grade it.
//
// NOTE: These constants mirror the real Israeli theory exam (30 questions, up to
// 4 wrong allowed → 26 to pass, 40 minutes). Verify against current regulations
// before launch — they're tunable here.
export const EXAM_CONFIG = {
  questionCount: 30,
  durationSec: 40 * 60, // 40 minutes
  passThreshold: 26, // correct answers needed to pass
} as const;

export interface ExamResult {
  score: number;
  total: number;
  passed: boolean;
  // per-topic tally keyed by TheoryQuestion.category (Hebrew topic)
  breakdown: Record<string, { correct: number; total: number }>;
  // wrong/unanswered questions
  missed: TheoryQuestion[];
}

// Build a fixed array of theory questions for one exam via a shuffle draw.
// Options are intrinsic to each question (fixed order + correctIndex), so they
// stay stable as the user navigates back and forth.
export function buildExam(
  questions: TheoryQuestion[],
  rng: () => number = Math.random,
  count: number = EXAM_CONFIG.questionCount,
): TheoryQuestion[] {
  const target = Math.min(count, questions.length);
  const order = questions.slice();
  for (let i = order.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [order[i], order[j]] = [order[j], order[i]];
  }
  return order.slice(0, target);
}

// Grade an exam. `answers[i]` is the selected option index for question i, or
// null if unanswered. Anything not equal to correctIndex counts as missed.
export function gradeExam(
  questions: TheoryQuestion[],
  answers: (number | null)[],
): ExamResult {
  const breakdown: Record<string, { correct: number; total: number }> = {};
  const missed: TheoryQuestion[] = [];
  let score = 0;

  questions.forEach((q, i) => {
    const topic = q.category;
    if (!breakdown[topic]) breakdown[topic] = { correct: 0, total: 0 };
    breakdown[topic].total += 1;

    const isCorrect = answers[i] === q.correctIndex;
    if (isCorrect) {
      score += 1;
      breakdown[topic].correct += 1;
    } else {
      missed.push(q);
    }
  });

  return {
    score,
    total: questions.length,
    passed: score >= EXAM_CONFIG.passThreshold,
    breakdown,
    missed,
  };
}
