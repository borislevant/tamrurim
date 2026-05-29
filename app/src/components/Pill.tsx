import type { ButtonHTMLAttributes } from "react";
import { cn } from "@/lib/cn";

interface PillProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  active?: boolean;
}

export function Pill({ active, className, ...props }: PillProps) {
  return (
    <button
      type="button"
      aria-pressed={active}
      className={cn(
        "rounded-pill px-4 h-9 text-[14px] font-semibold whitespace-nowrap",
        "border transition-colors duration-150 ease-out-soft",
        active
          ? "bg-brand text-white border-brand"
          : "bg-surface text-text-muted border-border hover:bg-surface-2",
        className,
      )}
      {...props}
    />
  );
}
