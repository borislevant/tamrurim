import {
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { AnswerEvent } from "@/data/types";
import { accuracyByWeek } from "@/engine/stats";

interface AccuracyChartProps {
  events: AnswerEvent[];
}

function weekLabel(ms: number): string {
  const d = new Date(ms);
  return `${d.getDate()}/${d.getMonth() + 1}`;
}

// Accuracy-over-time line chart (SPEC §7), one point per week.
export function AccuracyChart({ events }: AccuracyChartProps) {
  const data = accuracyByWeek(events).map((w) => ({
    label: weekLabel(w.weekStart),
    accuracy: Math.round(w.accuracy * 100),
  }));

  if (data.length < 2) {
    return (
      <p className="text-text-muted text-[14px] text-center py-8">
        תרגל לאורך זמן כדי לראות מגמת דיוק.
      </p>
    );
  }

  return (
    <ResponsiveContainer width="100%" height={180}>
      <LineChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: -16 }}>
        <XAxis
          dataKey="label"
          tick={{ fontSize: 12, fill: "var(--text-muted)" }}
          stroke="var(--border)"
        />
        <YAxis
          domain={[0, 100]}
          tick={{ fontSize: 12, fill: "var(--text-muted)" }}
          stroke="var(--border)"
          width={36}
          unit="%"
        />
        <Tooltip
          formatter={(v: number) => [`${v}%`, "דיוק"]}
          contentStyle={{
            background: "var(--surface)",
            border: "1px solid var(--border)",
            borderRadius: 12,
            fontSize: 13,
          }}
          labelStyle={{ color: "var(--text-muted)" }}
        />
        <Line
          type="monotone"
          dataKey="accuracy"
          stroke="var(--brand)"
          strokeWidth={2.5}
          dot={{ r: 3, fill: "var(--brand)" }}
          activeDot={{ r: 5 }}
        />
      </LineChart>
    </ResponsiveContainer>
  );
}
