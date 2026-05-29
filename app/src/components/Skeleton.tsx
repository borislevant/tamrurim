import { cn } from "@/lib/cn";

export function Skeleton({ className }: { className?: string }) {
  return (
    <div
      className={cn(
        "animate-pulse rounded-tile bg-surface-2",
        className,
      )}
      aria-hidden
    />
  );
}
