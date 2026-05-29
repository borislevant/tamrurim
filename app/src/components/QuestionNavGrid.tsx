import { cn } from "@/lib/cn";

interface QuestionNavGridProps {
  total: number;
  current: number;
  answered: boolean[];
  flagged: boolean[];
  onJump: (index: number) => void;
}

// Jump-to-question grid with answered / flagged / current markers.
export function QuestionNavGrid({
  total,
  current,
  answered,
  flagged,
  onJump,
}: QuestionNavGridProps) {
  return (
    <div
      className="grid grid-cols-6 gap-2"
      role="list"
      aria-label="ניווט בין שאלות"
    >
      {Array.from({ length: total }, (_, i) => {
        const isCurrent = i === current;
        return (
          <button
            key={i}
            type="button"
            onClick={() => onJump(i)}
            aria-current={isCurrent ? "true" : undefined}
            aria-label={`שאלה ${i + 1}${answered[i] ? " — נענתה" : ""}${
              flagged[i] ? " — מסומנת" : ""
            }`}
            className={cn(
              "tabular relative h-10 rounded-btn text-[14px] font-semibold",
              "border transition-colors duration-150 ease-out-soft min-h-[40px]",
              isCurrent
                ? "border-brand ring-2 ring-brand"
                : "border-border",
              answered[i]
                ? "bg-brand-tint text-brand-ink"
                : "bg-surface text-text-muted hover:bg-surface-2",
            )}
          >
            {i + 1}
            {flagged[i] && (
              <span
                className="absolute -top-1 -right-1 text-[10px] leading-none"
                aria-hidden
              >
                🚩
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}
