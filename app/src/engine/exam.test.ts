import { describe, expect, it } from "vitest";
import type { TheoryQuestion } from "@/data/types";
import { buildExam, EXAM_CONFIG, gradeExam } from "./exam";

function question(
  id: string,
  category = "תמרורים",
  correctIndex = 0,
): TheoryQuestion {
  return {
    id,
    question: `question-${id}`,
    options: [`a-${id}`, `b-${id}`, `c-${id}`, `d-${id}`],
    correctIndex,
    category,
    classes: ["B"],
    image: null,
    imageUrl: null,
    imageId: null,
  };
}

function seeded(seed: number): () => number {
  let s = seed;
  return () => {
    s = (s * 1103515245 + 12345) & 0x7fffffff;
    return s / 0x7fffffff;
  };
}

const pool: TheoryQuestion[] = [
  ...Array.from({ length: 20 }, (_, i) => question(`T-${i}`, "תמרורים", i % 4)),
  ...Array.from({ length: 20 }, (_, i) => question(`L-${i}`, "חוקי התנועה", i % 4)),
];

describe("EXAM_CONFIG", () => {
  it("matches the documented exam shape", () => {
    expect(EXAM_CONFIG.questionCount).toBe(30);
    expect(EXAM_CONFIG.durationSec).toBe(40 * 60);
    expect(EXAM_CONFIG.passThreshold).toBe(26);
  });
});

describe("buildExam", () => {
  it("builds the requested number of distinct questions", () => {
    const exam = buildExam(pool, seeded(1));
    expect(exam).toHaveLength(EXAM_CONFIG.questionCount);
    const ids = exam.map((q) => q.id);
    expect(new Set(ids).size).toBe(EXAM_CONFIG.questionCount);
  });

  it("each question has exactly 4 options and a valid correctIndex", () => {
    const exam = buildExam(pool, seeded(2), 5);
    for (const q of exam) {
      expect(q.options).toHaveLength(4);
      expect(q.correctIndex).toBeGreaterThanOrEqual(0);
      expect(q.correctIndex).toBeLessThanOrEqual(3);
    }
  });

  it("caps at pool size", () => {
    const small = pool.slice(0, 4);
    expect(buildExam(small, seeded(3), 30)).toHaveLength(4);
  });
});

describe("gradeExam", () => {
  it("scores correct answers and flags pass at threshold", () => {
    const exam = buildExam(pool, seeded(4));
    // Answer the first 26 correctly, leave the rest unanswered.
    const answers = exam.map((q, i) => (i < 26 ? q.correctIndex : null));
    const result = gradeExam(exam, answers);
    expect(result.score).toBe(26);
    expect(result.total).toBe(30);
    expect(result.passed).toBe(true);
    expect(result.missed).toHaveLength(4);
  });

  it("fails below threshold and reports per-topic breakdown", () => {
    const exam = buildExam(pool, seeded(5), 10);
    // Deliberately wrong: pick an index that differs from correctIndex.
    const answers = exam.map((q, i) =>
      i < 3 ? q.correctIndex : (q.correctIndex + 1) % 4,
    );
    const result = gradeExam(exam, answers);
    expect(result.score).toBe(3);
    expect(result.passed).toBe(false);
    const totals = Object.values(result.breakdown).reduce(
      (sum, b) => sum + b.total,
      0,
    );
    expect(totals).toBe(10);
  });

  it("treats unanswered questions as missed", () => {
    const exam = buildExam(pool, seeded(6), 5);
    const result = gradeExam(exam, [null, null, null, null, null]);
    expect(result.score).toBe(0);
    expect(result.missed).toHaveLength(5);
  });
});
