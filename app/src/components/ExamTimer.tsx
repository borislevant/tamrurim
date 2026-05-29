import { useEffect, useRef, useState } from "react";
import { cn } from "@/lib/cn";

interface ExamTimerProps {
  durationSec: number;
  onExpire: () => void;
  running?: boolean;
}

function format(totalSec: number): string {
  const m = Math.floor(totalSec / 60);
  const s = totalSec % 60;
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

// mm:ss countdown. Calls onExpire exactly once when it reaches zero.
export function ExamTimer({ durationSec, onExpire, running = true }: ExamTimerProps) {
  const [remaining, setRemaining] = useState(durationSec);
  const expiredRef = useRef(false);
  const onExpireRef = useRef(onExpire);
  onExpireRef.current = onExpire;

  useEffect(() => {
    if (!running) return;
    const id = setInterval(() => {
      setRemaining((r) => {
        if (r <= 1) {
          clearInterval(id);
          if (!expiredRef.current) {
            expiredRef.current = true;
            onExpireRef.current();
          }
          return 0;
        }
        return r - 1;
      });
    }, 1000);
    return () => clearInterval(id);
  }, [running]);

  const low = remaining <= 60;

  return (
    <span
      className={cn(
        "tabular font-heading font-bold text-[18px] tracking-wide",
        low ? "text-danger" : "text-text",
      )}
      role="timer"
      aria-label="זמן שנותר"
    >
      {format(remaining)}
    </span>
  );
}
