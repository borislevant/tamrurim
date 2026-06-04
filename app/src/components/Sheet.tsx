import { useEffect, type ReactNode } from "react";
import { cn } from "@/lib/cn";

interface SheetProps {
  open: boolean;
  onClose: () => void;
  title?: string;
  children: ReactNode;
}

export function Sheet({ open, onClose, title, children }: SheetProps) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center sm:items-center"
      role="dialog"
      aria-modal="true"
      aria-label={title}
    >
      <div
        className="absolute inset-0 bg-black/40"
        onClick={onClose}
      />
      <div
        className={cn(
          "relative w-full sm:max-w-md max-h-[85vh] overflow-y-auto",
          "rounded-t-card sm:rounded-card bg-surface border border-border shadow-soft",
          "p-5",
        )}
      >
        <div className="mx-auto mb-3 h-1.5 w-10 rounded-pill bg-border sm:hidden" />
        <div className="mb-3 flex items-start justify-between gap-3">
          {title ? (
            <h2 className="font-heading text-[18px] font-semibold text-text">
              {title}
            </h2>
          ) : (
            <span />
          )}
          <button
            type="button"
            onClick={onClose}
            aria-label="סגור"
            title="סגור"
            className="grid h-9 w-9 shrink-0 place-items-center rounded-pill border border-border bg-surface-2 text-[22px] font-semibold leading-none text-text-muted hover:text-text"
          >
            &times;
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}
