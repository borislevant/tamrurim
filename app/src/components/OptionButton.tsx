import type { ReactNode } from "react";
import { cn } from "@/lib/cn";

export type OptionState = "idle" | "correct" | "incorrect" | "dimmed";

interface OptionButtonProps {
  children: ReactNode;
  state?: OptionState;
  disabled?: boolean;
  selected?: boolean;
  onClick?: () => void;
}

const stateStyles: Record<OptionState, string> = {
  idle: "bg-surface border-border hover:bg-brand-tint hover:border-brand",
  correct: "bg-success-tint border-success animate-pop",
  incorrect: "bg-danger-tint border-danger animate-shake",
  dimmed: "bg-surface border-border opacity-60",
};

// Color is never the only signal (SPEC §9): correct/incorrect also render an icon.
function Icon({ state }: { state: OptionState }) {
  if (state === "correct")
    return <span className="text-success font-bold" aria-hidden>✓</span>;
  if (state === "incorrect")
    return <span className="text-danger font-bold" aria-hidden>✗</span>;
  return null;
}

export function OptionButton({
  children,
  state = "idle",
  disabled,
  selected,
  onClick,
}: OptionButtonProps) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={selected ?? false}
      disabled={disabled}
      onClick={onClick}
      className={cn(
        "w-full min-h-[44px] rounded-btn border-2 px-4 py-3",
        "flex items-center justify-between gap-3 text-right",
        "text-[16px] font-medium transition-colors duration-150 ease-out-soft",
        "disabled:cursor-default",
        stateStyles[state],
        // Selection highlight when there's no correctness feedback yet (exam).
        state === "idle" && selected && "bg-brand-tint border-brand",
      )}
    >
      <span className="flex-1">{children}</span>
      <Icon state={state} />
    </button>
  );
}
