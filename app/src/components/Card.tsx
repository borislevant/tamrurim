import type { HTMLAttributes } from "react";
import { cn } from "@/lib/cn";

interface CardProps extends HTMLAttributes<HTMLDivElement> {
  interactive?: boolean;
}

export function Card({ interactive, className, ...props }: CardProps) {
  return (
    <div
      className={cn(
        "rounded-card bg-surface border border-border shadow-soft",
        interactive &&
          "transition-transform duration-200 ease-out-soft hover:-translate-y-0.5 cursor-pointer",
        className,
      )}
      {...props}
    />
  );
}
