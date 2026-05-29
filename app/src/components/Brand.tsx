// Brand marks for the site header.
// - AppMark: the product icon (blue tile + warning triangle), as inline SVG so
//   it inherits theme tokens.
// - LevantBy: the company attribution. Renders the real Levant logo asset
//   (public/LevantsLogo.svg) — a self-contained dark badge with the A&B
//   monogram, LEVANTS wordmark, and taglines, so it reads the same in
//   light and dark mode.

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

// Levant company logo lockup. The asset is a self-contained 2:1 dark badge,
// so we render it as a fixed-height <img> and let the width scale.
export function LevantBy({ height = 34 }: { height?: number }) {
  return (
    <img
      src="/LevantsLogo.svg"
      alt="Levant"
      height={height}
      style={{ height }}
      className="w-auto rounded-btn"
    />
  );
}
