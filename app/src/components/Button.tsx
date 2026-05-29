import type { ButtonHTMLAttributes } from "react";
import { cn } from "@/lib/cn";

type Variant = "primary" | "secondary" | "ghost";
type Size = "md" | "lg";

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
  size?: Size;
}

const variants: Record<Variant, string> = {
  primary:
    "bg-brand text-white hover:bg-brand-ink active:bg-brand-ink shadow-soft",
  secondary:
    "bg-surface text-text border border-border hover:bg-surface-2",
  ghost: "bg-transparent text-text hover:bg-surface-2",
};

const sizes: Record<Size, string> = {
  md: "h-11 px-4 text-[16px]",
  lg: "h-14 px-6 text-[18px]",
};

export function Button({
  variant = "primary",
  size = "md",
  className,
  ...props
}: ButtonProps) {
  return (
    <button
      className={cn(
        "inline-flex items-center justify-center gap-2 rounded-btn font-semibold",
        "transition-colors duration-200 ease-out-soft",
        "disabled:opacity-50 disabled:pointer-events-none",
        "min-h-[44px]",
        variants[variant],
        sizes[size],
        className,
      )}
      {...props}
    />
  );
}
