import type { Config } from "tailwindcss";

// Colors map to CSS variables defined in src/styles/tokens.css.
// Components must reference these semantic names, never raw hex.
const config: Config = {
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  darkMode: "class",
  theme: {
    extend: {
      colors: {
        bg: "var(--bg)",
        surface: "var(--surface)",
        "surface-2": "var(--surface-2)",
        border: "var(--border)",
        text: "var(--text)",
        "text-muted": "var(--text-muted)",
        brand: "var(--brand)",
        "brand-ink": "var(--brand-ink)",
        "brand-tint": "var(--brand-tint)",
        success: "var(--success)",
        "success-tint": "var(--success-tint)",
        danger: "var(--danger)",
        "danger-tint": "var(--danger-tint)",
        warn: "var(--warn)",
      },
      borderRadius: {
        card: "16px",
        btn: "12px",
        tile: "12px",
        pill: "999px",
      },
      boxShadow: {
        soft: "0 1px 2px rgba(0,0,0,.04), 0 4px 16px rgba(0,0,0,.06)",
      },
      fontFamily: {
        sans: ["Assistant", "system-ui", "sans-serif"],
        heading: ["Heebo", "Assistant", "system-ui", "sans-serif"],
      },
      transitionTimingFunction: {
        "ease-out-soft": "cubic-bezier(0.16, 1, 0.3, 1)",
      },
      keyframes: {
        shake: {
          "0%, 100%": { transform: "translateX(0)" },
          "20%, 60%": { transform: "translateX(-6px)" },
          "40%, 80%": { transform: "translateX(6px)" },
        },
        pop: {
          "0%": { transform: "scale(1)" },
          "50%": { transform: "scale(1.04)" },
          "100%": { transform: "scale(1)" },
        },
      },
      animation: {
        shake: "shake 0.4s ease-in-out",
        pop: "pop 0.25s ease-out",
      },
    },
  },
  plugins: [],
};

export default config;
