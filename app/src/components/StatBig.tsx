import { cn } from "@/lib/cn";

interface StatBigProps {
  value: string;
  label: string;
  className?: string;
}

export function StatBig({ value, label, className }: StatBigProps) {
  return (
    <div className={cn("flex flex-col", className)}>
      <span className="tabular font-heading text-[40px] leading-none font-bold text-text">
        {value}
      </span>
      <span className="mt-1 text-[14px] text-text-muted">{label}</span>
    </div>
  );
}
