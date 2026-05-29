import type { Sign } from "@/data/types";

export type Difficulty = "normal" | "hard";
export type QuestionKind = "imageToName" | "nameToImage";

export interface Question {
  sign: Sign; // the correct answer
  options: Sign[]; // 4 shuffled options including the correct sign
  kind: QuestionKind;
}

export interface BuildOptions {
  difficulty?: Difficulty;
  kind?: QuestionKind;
  optionCount?: number;
  rng?: () => number; // injectable for deterministic tests
}

function shuffle<T>(arr: T[], rng: () => number): T[] {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

// Distractor sourcing mirrors the legacy app:
//   normal -> any other sign
//   hard   -> visually/semantically similar signs (similarTo), falling back to
//             same-category, then to any sign if still short.
export function pickDistractors(
  sign: Sign,
  pool: Sign[],
  count: number,
  difficulty: Difficulty,
  rng: () => number,
): Sign[] {
  const others = pool.filter((s) => s.id !== sign.id);
  const chosen: Sign[] = [];
  const used = new Set<string>([sign.id]);

  const addFrom = (candidates: Sign[]) => {
    for (const c of shuffle(candidates, rng)) {
      if (chosen.length >= count) break;
      if (!used.has(c.id)) {
        used.add(c.id);
        chosen.push(c);
      }
    }
  };

  if (difficulty === "hard") {
    const byId = new Map(pool.map((s) => [s.id, s]));
    const similar = sign.similarTo
      .map((id) => byId.get(id))
      .filter((s): s is Sign => Boolean(s));
    addFrom(similar);
    if (chosen.length < count) {
      addFrom(others.filter((s) => s.category === sign.category));
    }
  }

  if (chosen.length < count) addFrom(others);
  return chosen;
}

export function buildQuestion(
  sign: Sign,
  pool: Sign[],
  opts: BuildOptions = {},
): Question {
  const {
    difficulty = "normal",
    kind = "imageToName",
    optionCount = 4,
    rng = Math.random,
  } = opts;

  const distractors = pickDistractors(
    sign,
    pool,
    optionCount - 1,
    difficulty,
    rng,
  );
  const options = shuffle([sign, ...distractors], rng);
  return { sign, options, kind };
}

// Ordered queue of signs to quiz. Plain shuffle in Phase 1; the adaptive
// scheduler (SPEC §4.1) will replace this in Phase 2.
export function buildSession(
  pool: Sign[],
  size: number,
  rng: () => number = Math.random,
): Sign[] {
  return shuffle(pool, rng).slice(0, Math.min(size, pool.length));
}
