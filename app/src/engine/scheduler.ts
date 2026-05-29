import type { Sign, SignState } from "@/data/types";
import { emptySignState } from "@/store/ProgressStore";

// Adaptive scheduler (SPEC §4.1): a simplified SM-2 spaced-repetition scheme.
// Pure module — no UI, no storage. The store wires `review` into recordAnswer
// and the Practice route uses `selectSession` for adaptive question ordering.

const DAY = 24 * 60 * 60 * 1000;
const MIN_EASE = 1.3;
const MAX_EASE = 3.0;
const FIRST_INTERVAL = 1; // days, after the first correct answer
const SECOND_INTERVAL = 3; // days, after the second consecutive correct answer

function intervalOf(state: SignState): number {
  return state.intervalDays ?? 0;
}

// Update a sign's SM-2 state after an answer.
export function review(
  state: SignState,
  isCorrect: boolean,
  now: number = Date.now(),
): SignState {
  const base: SignState = {
    ...state,
    totalSeen: state.totalSeen + 1,
    totalCorrect: state.totalCorrect + (isCorrect ? 1 : 0),
    lastSeen: now,
  };

  if (isCorrect) {
    const correctStreak = state.correctStreak + 1;
    const ease = Math.min(MAX_EASE, state.ease + 0.1);
    const prevInterval = intervalOf(state);
    let intervalDays: number;
    if (correctStreak <= 1) intervalDays = FIRST_INTERVAL;
    else if (correctStreak === 2) intervalDays = SECOND_INTERVAL;
    else intervalDays = Math.max(1, Math.round(prevInterval * ease));
    return {
      ...base,
      correctStreak,
      ease,
      intervalDays,
      dueAt: now + intervalDays * DAY,
    };
  }

  // Wrong: reset streak, drop ease, make it immediately due (highest weight).
  return {
    ...base,
    correctStreak: 0,
    ease: Math.max(MIN_EASE, state.ease - 0.2),
    intervalDays: 0,
    dueAt: now,
  };
}

// Higher weight => more likely to be selected for the next session.
export function selectionWeight(
  state: SignState | undefined,
  now: number = Date.now(),
): number {
  // Never-seen signs get a strong baseline so new material surfaces.
  if (!state || state.totalSeen === 0) return 3;

  let weight = 1;

  // Due for review.
  if (state.dueAt != null && state.dueAt <= now) weight += 2;

  // Low mastery (accuracy on this sign).
  const mastery = state.totalCorrect / state.totalSeen;
  weight += (1 - mastery) * 2;

  // Recent mistake (streak broken).
  if (state.correctStreak === 0) weight += 1.5;

  // Mastered/known signs keep a small nonzero weight (confidence sprinkle).
  if (state.known || state.correctStreak >= 3) weight = Math.max(0.2, weight * 0.2);

  return Math.max(0.2, weight);
}

// Weighted draw without replacement. Generic over any id-bearing item (signs in
// Practice, theory questions in the theory deck) — states are keyed by item id.
export function selectSession<T extends { id: string }>(
  items: T[],
  states: Record<string, SignState>,
  size: number,
  opts: { rng?: () => number; now?: number } = {},
): T[] {
  const { rng = Math.random, now = Date.now() } = opts;
  const pool = items.map((item) => ({
    item,
    weight: selectionWeight(states[item.id], now),
  }));

  const result: T[] = [];
  const target = Math.min(size, pool.length);

  while (result.length < target && pool.length > 0) {
    const total = pool.reduce((sum, p) => sum + p.weight, 0);
    let r = rng() * total;
    let idx = 0;
    for (let i = 0; i < pool.length; i++) {
      r -= pool[i].weight;
      if (r <= 0) {
        idx = i;
        break;
      }
    }
    result.push(pool[idx].item);
    pool.splice(idx, 1);
  }

  return result;
}

export interface WeakPoint<T extends { id: string } = Sign> {
  item: T;
  errorRate: number; // 0..1 over this item's answers
  weight: number;
}

// Auto-generated deck of the most-missed items (the retention hook). Ranks by
// recent error rate × selection weight; requires the item to have been seen.
export function weakPoints<T extends { id: string }>(
  items: T[],
  states: Record<string, SignState>,
  k: number,
  now: number = Date.now(),
): WeakPoint<T>[] {
  return items
    .map((item) => {
      const state = states[item.id] ?? emptySignState(item.id);
      return { item, state };
    })
    .filter(({ state }) => state.totalSeen > 0)
    .map(({ item, state }) => {
      const errorRate = 1 - state.totalCorrect / state.totalSeen;
      return {
        item,
        errorRate,
        weight: errorRate * selectionWeight(state, now),
      };
    })
    .filter((wp) => wp.errorRate > 0)
    .sort((a, b) => b.weight - a.weight)
    .slice(0, k);
}
