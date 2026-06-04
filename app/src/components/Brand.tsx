import { asset } from "@/lib/asset";

// Brand marks for the site header.
// - AppMark: a compact traffic-sign tile with the Hebrew "ת", rendered inline
//   so it inherits theme tokens.
// - LevantBy: the company attribution. Renders the real Levant logo asset
//   (public/LevantsLogo.svg) — a self-contained dark badge with the A&B
//   monogram, LEVANTS wordmark, and taglines, so it reads the same in
//   light and dark mode.

export function AppMark({ size = 34 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden>
      <rect width="64" height="64" rx="12" fill="var(--brand)" />
      <path
        d="M32 8.5 54.5 31 32 53.5 9.5 31 32 8.5Z"
        fill="var(--surface)"
      />
      <path
        d="M32 14.5 48.5 31 32 47.5 15.5 31 32 14.5Z"
        fill="var(--brand-tint)"
        stroke="var(--brand)"
        strokeWidth="2"
      />
      <path
        d="M20.5 31h23"
        stroke="var(--warn)"
        strokeLinecap="round"
        strokeWidth="3"
      />
      <text
        x="32"
        y="38"
        fill="var(--brand)"
        direction="rtl"
        dominantBaseline="middle"
        fontFamily="Assistant, system-ui, sans-serif"
        fontSize="26"
        fontWeight="800"
        textAnchor="middle"
      >
        ת
      </text>
    </svg>
  );
}

// Levant company logo lockup. The asset is a self-contained 2:1 dark badge,
// so we render it as a fixed-height <img> and let the width scale.
export function LevantBy({ height = 34 }: { height?: number }) {
  return (
    <img
      src={asset("/LevantsLogo.svg")}
      alt="Levant"
      height={height}
      style={{ height }}
      className="w-auto rounded-btn"
    />
  );
}
