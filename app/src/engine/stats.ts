import type { AnswerEvent, Sign, SignState } from "@/data/types";
import { MASTERY_STREAK } from "@/store/localStorageStore";

// Progress analytics (SPEC §7). Pure helpers that turn raw answer events and
// sign states into chart-ready series. No UI, no storage.

const DAY = 24 * 60 * 60 * 1000;

function startOfDay(ms: number): number {
  const d = new Date(ms);
  d.setHours(0, 0, 0, 0);
  return d.getTime();
}

// Week starts on Sunday (Israeli calendar convention).
function startOfWeek(ms: number): number {
  const d = new Date(startOfDay(ms));
  d.setDate(d.getDate() - d.getDay());
  return d.getTime();
}

export interface WeekAccuracy {
  weekStart: number; // epoch ms, Sunday
  accuracy: number; // 0..1
  count: number; // answers that week
}

// Accuracy per calendar week, oldest → newest.
export function accuracyByWeek(events: AnswerEvent[]): WeekAccuracy[] {
  const buckets = new Map<number, { correct: number; count: number }>();
  for (const e of events) {
    const wk = startOfWeek(e.createdAt);
    const b = buckets.get(wk) ?? { correct: 0, count: 0 };
    b.count += 1;
    if (e.isCorrect) b.correct += 1;
    buckets.set(wk, b);
  }
  return [...buckets.entries()]
    .sort((a, b) => a[0] - b[0])
    .map(([weekStart, b]) => ({
      weekStart,
      accuracy: b.count ? b.correct / b.count : 0,
      count: b.count,
    }));
}

export interface DayCell {
  date: number; // start-of-day epoch ms
  count: number; // answers that day
}

// A contiguous grid of the last `weeks` weeks (ending today), one cell per day,
// for a GitHub-style activity heatmap. Always returns weeks*7 cells.
export function activeDays(events: AnswerEvent[], weeks = 12): DayCell[] {
  const counts = new Map<number, number>();
  for (const e of events) {
    const d = startOfDay(e.createdAt);
    counts.set(d, (counts.get(d) ?? 0) + 1);
  }

  const today = startOfDay(Date.now());
  // End the grid on the Saturday of the current week so columns are full weeks.
  const endOfWeek = startOfWeek(today) + 6 * DAY;
  const totalDays = weeks * 7;
  const cells: DayCell[] = [];
  for (let i = totalDays - 1; i >= 0; i--) {
    const date = endOfWeek - i * DAY;
    cells.push({ date, count: counts.get(date) ?? 0 });
  }
  return cells;
}

export interface CategoryMastery {
  category: string;
  mastered: number;
  total: number;
}

// Per-category mastered/total, mirroring the Home category rings.
export function categoryMastery(
  signs: Sign[],
  states: Record<string, SignState>,
): CategoryMastery[] {
  const map = new Map<string, { mastered: number; total: number }>();
  for (const sign of signs) {
    const entry = map.get(sign.category) ?? { mastered: 0, total: 0 };
    entry.total += 1;
    const st = states[sign.id];
    if (st && (st.known || st.correctStreak >= MASTERY_STREAK)) {
      entry.mastered += 1;
    }
    map.set(sign.category, entry);
  }
  return [...map.entries()].map(([category, v]) => ({ category, ...v }));
}
