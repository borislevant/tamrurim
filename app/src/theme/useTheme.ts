import { create } from "zustand";

type ThemeMode = "light" | "dark";

const STORAGE_KEY = "tamrurim.theme";

function initialMode(): ThemeMode {
  const stored = localStorage.getItem(STORAGE_KEY);
  if (stored === "light" || stored === "dark") return stored;
  // No explicit choice yet: honor the OS preference (default light otherwise).
  return window.matchMedia("(prefers-color-scheme: dark)").matches
    ? "dark"
    : "light";
}

function apply(mode: ThemeMode) {
  document.documentElement.classList.toggle("dark", mode === "dark");
}

interface ThemeState {
  mode: ThemeMode;
  toggle: () => void;
  setMode: (mode: ThemeMode) => void;
}

export const useTheme = create<ThemeState>((set, get) => ({
  mode: "light",
  toggle: () => get().setMode(get().mode === "dark" ? "light" : "dark"),
  setMode: (mode) => {
    localStorage.setItem(STORAGE_KEY, mode);
    apply(mode);
    set({ mode });
  },
}));

// Apply the resolved theme before React renders to avoid a flash.
export function bootstrapTheme() {
  const mode = initialMode();
  apply(mode);
  useTheme.setState({ mode });
}
