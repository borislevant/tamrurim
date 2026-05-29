import { describe, expect, it } from "vitest";
import type { Sign, SignState } from "@/data/types";
import { emptySignState } from "@/store/ProgressStore";
import {
  review,
  selectSession,
  selectionWeight,
  weakPoints,
} from "./scheduler";

const DAY = 24 * 60 * 60 * 1000;
const NOW = 1_700_000_000_000;

function sign(id: string, category: Sign["category"] = "warning"): Sign {
  return {
    id,
    category,
    categoryHe: category,
    image: `/signs/${id}.svg`,
    name: `name-${id}`,
    meaning: `meaning-${id}`,
    tags: [],
    similarTo: [],
  };
}

function seeded(seed: number): () => number {
  let s = seed;
  return () => {
    s = (s * 1103515245 + 12345) & 0x7fffffff;
    return s / 0x7fffffff;
  };
}

function withCorrect(n: number): SignState {
  let state = emptySignState("x");
  for (let i = 0; i < n; i++) state = review(state, true, NOW);
  return state;
}

describe("review — correct answers", () => {
  it("first correct sets a 1-day interval and grows ease", () => {
    const next = review(emptySignState("a"), true, NOW);
    expect(next.correctStreak).toBe(1);
    expect(next.intervalDays).toBe(1);
    expect(next.ease).toBeCloseTo(2.6);
    expect(next.dueAt).toBe(NOW + 1 * DAY);
    expect(next.totalSeen).toBe(1);
    expect(next.totalCorrect).toBe(1);
  });

  it("second correct sets a 3-day interval", () => {
    const next = withCorrect(2);
    expect(next.correctStreak).toBe(2);
    expect(next.intervalDays).toBe(3);
  });

  it("third correct multiplies the previous interval by ease", () => {
    const after2 = withCorrect(2); // interval 3, ease 2.7
    const after3 = review(after2, true, NOW);
    expect(after3.intervalDays).toBe(Math.round(3 * after3.ease));
    expect(after3.ease).toBeLessThanOrEqual(3.0);
  });

  it("caps ease at 3.0", () => {
    const next = withCorrect(20);
    expect(next.ease).toBeLessThanOrEqual(3.0);
  });
});

describe("review — wrong answers", () => {
  it("resets streak, drops ease, and makes the sign immediately due", () => {
    const good = withCorrect(3);
    const bad = review(good, false, NOW);
    expect(bad.correctStreak).toBe(0);
    expect(bad.intervalDays).toBe(0);
    expect(bad.dueAt).toBe(NOW);
    expect(bad.ease).toBeCloseTo(good.ease - 0.2);
    expect(bad.totalSeen).toBe(good.totalSeen + 1);
  });

  it("floors ease at 1.3", () => {
    let state = emptySignState("z");
    for (let i = 0; i < 20; i++) state = review(state, false, NOW);
    expect(state.ease).toBeGreaterThanOrEqual(1.3);
  });
});

describe("selectionWeight", () => {
  it("gives unseen signs a strong baseline", () => {
    expect(selectionWeight(undefined, NOW)).toBe(3);
    expect(selectionWeight(emptySignState("a"), NOW)).toBe(3);
  });

  it("weights a due, recently-missed sign higher than a mastered one", () => {
    const missed = review(emptySignState("m"), false, NOW);
    const mastered = withCorrect(5);
    expect(selectionWeight(missed, NOW)).toBeGreaterThan(
      selectionWeight(mastered, NOW),
    );
  });

  it("keeps mastered signs at a small nonzero weight", () => {
    const mastered = withCorrect(5);
    const w = selectionWeight(mastered, NOW + 100 * DAY);
    expect(w).toBeGreaterThan(0);
    expect(w).toBeLessThan(3);
  });
});

describe("selectSession", () => {
  it("returns unique signs capped at size", () => {
    const signs = [sign("a"), sign("b"), sign("c"), sign("d")];
    const session = selectSession(signs, {}, 3, { rng: seeded(7), now: NOW });
    expect(session).toHaveLength(3);
    expect(new Set(session.map((s) => s.id)).size).toBe(3);
  });

  it("caps at pool size", () => {
    const signs = [sign("a"), sign("b")];
    const session = selectSession(signs, {}, 10, { rng: seeded(8), now: NOW });
    expect(session).toHaveLength(2);
  });
});

describe("weakPoints", () => {
  it("returns most-missed seen signs, ranked, excluding unseen and perfect", () => {
    const signs = [sign("a"), sign("b"), sign("c"), sign("d")];
    const states: Record<string, SignState> = {
      // a: 1/3 correct -> high error rate
      a: { ...emptySignState("a"), totalSeen: 3, totalCorrect: 1, correctStreak: 0 },
      // b: 2/3 correct -> some error
      b: { ...emptySignState("b"), totalSeen: 3, totalCorrect: 2, correctStreak: 0 },
      // c: perfect -> excluded
      c: { ...emptySignState("c"), totalSeen: 3, totalCorrect: 3, correctStreak: 3 },
      // d: unseen -> excluded
    };
    const wp = weakPoints(signs, states, 5, NOW);
    const ids = wp.map((w) => w.item.id);
    expect(ids).toEqual(["a", "b"]);
    expect(wp[0].errorRate).toBeGreaterThan(wp[1].errorRate);
  });

  it("respects top-K", () => {
    const signs = [sign("a"), sign("b"), sign("c")];
    const states: Record<string, SignState> = {
      a: { ...emptySignState("a"), totalSeen: 2, totalCorrect: 0 },
      b: { ...emptySignState("b"), totalSeen: 2, totalCorrect: 0 },
      c: { ...emptySignState("c"), totalSeen: 2, totalCorrect: 0 },
    };
    expect(weakPoints(signs, states, 2, NOW)).toHaveLength(2);
  });
});
