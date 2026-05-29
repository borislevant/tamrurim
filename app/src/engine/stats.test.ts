import { describe, expect, it } from "vitest";
import type { AnswerEvent, Sign, SignState } from "@/data/types";
import { emptySignState } from "@/store/ProgressStore";
import { accuracyByWeek, activeDays, categoryMastery } from "./stats";

const DAY = 24 * 60 * 60 * 1000;

function ev(createdAt: number, isCorrect: boolean): AnswerEvent {
  return {
    id: `${createdAt}-${Math.random()}`,
    signId: "s",
    mode: "practice",
    isCorrect,
    createdAt,
  };
}

function sign(id: string, category: Sign["category"]): Sign {
  return {
    id,
    category,
    categoryHe: category,
    image: `/signs/${id}.svg`,
    name: id,
    meaning: id,
    tags: [],
    similarTo: [],
  };
}

describe("accuracyByWeek", () => {
  it("buckets answers into weeks with correct accuracy", () => {
    const now = Date.now();
    const lastWeek = now - 8 * DAY;
    const events = [
      ev(now, true),
      ev(now, false),
      ev(lastWeek, true),
      ev(lastWeek, true),
    ];
    const series = accuracyByWeek(events);
    expect(series.length).toBeGreaterThanOrEqual(1);
    // oldest first
    expect(series[0].weekStart).toBeLessThan(series[series.length - 1].weekStart);
    const total = series.reduce((s, w) => s + w.count, 0);
    expect(total).toBe(4);
  });

  it("returns empty for no events", () => {
    expect(accuracyByWeek([])).toEqual([]);
  });
});

describe("activeDays", () => {
  it("returns weeks*7 cells", () => {
    expect(activeDays([], 12)).toHaveLength(84);
    expect(activeDays([], 4)).toHaveLength(28);
  });

  it("counts answers on the right day", () => {
    const today = Date.now();
    const cells = activeDays([ev(today, true), ev(today, false)], 12);
    const total = cells.reduce((s, c) => s + c.count, 0);
    expect(total).toBe(2);
  });
});

describe("categoryMastery", () => {
  it("counts mastered per category", () => {
    const signs = [
      sign("a", "warning"),
      sign("b", "warning"),
      sign("c", "prohibition"),
    ];
    const states: Record<string, SignState> = {
      a: { ...emptySignState("a"), correctStreak: 3 },
      b: { ...emptySignState("b"), known: true },
      // c not mastered
    };
    const result = categoryMastery(signs, states);
    const warning = result.find((r) => r.category === "warning")!;
    const prohibition = result.find((r) => r.category === "prohibition")!;
    expect(warning).toEqual({ category: "warning", mastered: 2, total: 2 });
    expect(prohibition).toEqual({ category: "prohibition", mastered: 0, total: 1 });
  });
});
