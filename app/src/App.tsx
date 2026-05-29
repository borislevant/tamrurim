import { NavLink, Outlet } from "react-router-dom";
import { cn } from "@/lib/cn";
import { OfflineBanner } from "@/components/OfflineBanner";
import { useTheme } from "@/theme/useTheme";

const navItems = [
  { to: "/", label: "בית", end: true },
  { to: "/study", label: "לימוד", end: false },
  { to: "/practice", label: "תרגול", end: false },
  { to: "/theory", label: "תיאוריה", end: false },
  { to: "/exam", label: "מבחן", end: false },
];

function ThemeToggle() {
  const { mode, toggle } = useTheme();
  return (
    <button
      type="button"
      onClick={toggle}
      aria-label="החלף מצב תצוגה"
      className="h-10 w-10 rounded-pill border border-border bg-surface text-[18px] hover:bg-surface-2"
    >
      {mode === "dark" ? "☀️" : "🌙"}
    </button>
  );
}

export function App() {
  return (
    <div className="min-h-screen flex flex-col">
      <OfflineBanner />
      <header className="sticky top-0 z-40 bg-bg/90 backdrop-blur border-b border-border">
        <div className="mx-auto max-w-2xl px-4 h-14 flex items-center justify-between">
          <span className="font-heading text-[20px] font-bold text-brand">
            תמרורים
          </span>
          <ThemeToggle />
        </div>
      </header>

      <main className="flex-1 mx-auto w-full max-w-2xl px-4 py-5 pb-24">
        <Outlet />
      </main>

      <nav className="fixed bottom-0 inset-x-0 z-40 bg-surface border-t border-border">
        <div className="mx-auto max-w-2xl flex">
          {navItems.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={({ isActive }) =>
                cn(
                  "flex-1 py-3 text-center text-[14px] font-semibold min-h-[44px]",
                  isActive ? "text-brand" : "text-text-muted",
                )
              }
            >
              {item.label}
            </NavLink>
          ))}
        </div>
      </nav>
    </div>
  );
}
