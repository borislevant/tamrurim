// Brand marks for the site header.
// - AppMark: the product icon (blue tile + warning triangle), as inline SVG so
//   it inherits theme tokens.
// - LevantMark / LevantBy: the company attribution. The mark is a minimalist
//   "sunrise over a horizon" monogram (Levant = "the rising / the east").
//   PLACEHOLDER — replace with the real Levant logo asset when available
//   (drop it in public/ and swap LevantMark's contents for an <img>).

export function AppMark({ size = 34 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden>
      <rect width="64" height="64" rx="14" fill="var(--brand)" />
      <path d="M32 12 52 50H12L32 12Z" fill="var(--surface)" />
      <rect x="29.5" y="26" width="5" height="12" rx="2.5" fill="var(--brand)" />
      <circle cx="32" cy="43.5" r="2.8" fill="var(--brand)" />
    </svg>
  );
}

export function LevantMark({ size = 18 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      aria-hidden
    >
      <path d="M5 16a7 7 0 0 1 14 0" />
      <line x1="3" y1="16" x2="21" y2="16" />
      <line x1="12" y1="3" x2="12" y2="5.5" />
      <line x1="5.5" y1="6" x2="7" y2="7.5" />
      <line x1="18.5" y1="6" x2="17" y2="7.5" />
    </svg>
  );
}

// "Levant" attribution lockup, kept subtle (muted, small caps).
export function LevantBy({ withWord = false }: { withWord?: boolean }) {
  return (
    <span className="flex items-center gap-1.5 text-text-muted" aria-label="by Levant">
      {withWord && (
        <span className="text-[11px] font-medium tracking-wide opacity-70">by</span>
      )}
      <LevantMark size={16} />
      <span className="text-[12px] font-semibold tracking-[0.14em] uppercase">
        Levant
      </span>
    </span>
  );
}
