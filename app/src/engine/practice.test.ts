import { describe, expect, it } from "vitest";
import type { Sign } from "@/data/types";
import { buildQuestion, buildSession, pickDistractors } from "./practice";

function sign(id: string, category: Sign["category"], similarTo: string[] = []): Sign {
  return {
    id,
    category,
    categoryHe: category,
    image: `/signs/${id}.svg`,
    name: `name-${id}`,
    meaning: `meaning-${id}`,
    tags: [],
    similarTo,
  };
}

// Deterministic RNG so tests don't flake.
function seeded(seed: number): () => number {
  let s = seed;
  return () => {
    s = (s * 1103515245 + 12345) & 0x7fffffff;
    return s / 0x7fffffff;
  };
}

const pool: Sign[] = [
  sign("W-1", "warning", ["W-2", "W-3"]),
  sign("W-2", "warning"),
  sign("W-3", "warning"),
  sign("W-4", "warning"),
  sign("P-1", "prohibition"),
  sign("P-2", "prohibition"),
  sign("P-3", "prohibition"),
];

describe("buildQuestion", () => {
  it("returns optionCount options including the correct sign, no duplicates", () => {
    const q = buildQuestion(pool[0], pool, { rng: seeded(1) });
    expect(q.options).toHaveLength(4);
    expect(q.options).toContainEqual(pool[0]);
    expect(new Set(q.options.map((o) => o.id)).size).toBe(4);
  });

  it("respects the requested kind", () => {
    const q = buildQuestion(pool[0], pool, { kind: "nameToImage", rng: seeded(2) });
    expect(q.kind).toBe("nameToImage");
  });
});

describe("pickDistractors — hard mode", () => {
  it("prefers similarTo signs", () => {
    const target = pool[0]; // W-1, similarTo W-2, W-3
    const distractors = pickDistractors(target, pool, 2, "hard", seeded(3));
    const ids = distractors.map((d) => d.id).sort();
    expect(ids).toEqual(["W-2", "W-3"]);
  });

  it("falls back to same-category then any when similarTo is insufficient", () => {
    const target = sign("W-9", "warning", []); // no similarTo
    const distractors = pickDistractors(target, pool, 3, "hard", seeded(4));
    expect(distractors).toHaveLength(3);
    expect(distractors.every((d) => d.id !== target.id)).toBe(true);
  });
});

describe("buildSession", () => {
  it("caps at pool size and returns unique signs", () => {
    const session = buildSession(pool, 100, seeded(5));
    expect(session).toHaveLength(pool.length);
    expect(new Set(session.map((s) => s.id)).size).toBe(pool.length);
  });
});
