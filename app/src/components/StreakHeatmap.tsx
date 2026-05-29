import { cn } from "@/lib/cn";
import type { AnswerEvent } from "@/data/types";
import { activeDays } from "@/engine/stats";

interface StreakHeatmapProps {
  events: AnswerEvent[];
  weeks?: number;
}

// Intensity bucket for a day's answer count.
function level(count: number): 0 | 1 | 2 | 3 {
  if (count === 0) return 0;
  if (count < 5) return 1;
  if (count < 15) return 2;
  return 3;
}

// NOTE: `bg-brand/30` slash-opacity doesn't work here because --brand holds a
// hex value, not rgb channels — Tailwind would emit invalid CSS. Use the
// standalone `opacity-*` utility on a solid brand background instead.
const levelClass: Record<0 | 1 | 2 | 3, string> = {
  0: "bg-surface-2",
  1: "bg-brand opacity-40",
  2: "bg-brand opacity-70",
  3: "bg-brand",
};

// Hand-rolled calendar grid of active days (SPEC §7). Columns = weeks (Sun→Sat
// top→bottom). RTL-friendly: newest week sits on the left.
export function StreakHeatmap({ events, weeks = 12 }: StreakHeatmapProps) {
  const cells = activeDays(events, weeks);

  // Group into week columns of 7 (Sunday-first).
  const columns: { date: number; count: number }[][] = [];
  for (let i = 0; i < cells.length; i += 7) {
    columns.push(cells.slice(i, i + 7));
  }

  return (
    <div className="flex flex-col gap-2">
      {/* newest week first in RTL -> reverse column order */}
      <div className="flex gap-1 flex-row-reverse justify-end" role="img" aria-label="פעילות לאורך זמן">
        {columns.map((col, ci) => (
          <div key={ci} className="flex flex-col gap-1">
            {col.map((cell) => (
              <div
                key={cell.date}
                title={`${new Date(cell.date).toLocaleDateString("he-IL")} — ${cell.count} תשובות`}
                className={cn("h-3 w-3 rounded-[3px]", levelClass[level(cell.count)])}
              />
            ))}
          </div>
        ))}
      </div>
      <div className="flex items-center gap-1 justify-end text-[11px] text-text-muted">
        <span>פחות</span>
        {([0, 1, 2, 3] as const).map((l) => (
          <span key={l} className={cn("h-3 w-3 rounded-[3px]", levelClass[l])} />
        ))}
        <span>יותר</span>
      </div>
    </div>
  );
}
