import { Link, NavLink, Outlet } from "react-router-dom";
import { cn } from "@/lib/cn";
import { AppMark, LevantBy } from "@/components/Brand";
import { OfflineBanner } from "@/components/OfflineBanner";
import { useTheme } from "@/theme/useTheme";

const navItems = [
  { to: "/", label: "בית", end: true },
  { to: "/manual", label: "לימוד", end: false },
  { to: "/study", label: "תמרורים", end: false },
  { to: "/theory", label: "שאלות", end: false },
  { to: "/exam", label: "מבחן", end: false },
];

function ThemeToggle() {
  const { mode, toggle } = useTheme();
  const isDark = mode === "dark";

  return (
    <button
      type="button"
      onClick={toggle}
      aria-label="החלף מצב תצוגה"
      className="inline-flex h-10 w-10 items-center justify-center rounded-pill border border-border bg-surface text-text hover:bg-surface-2"
    >
      {isDark ? (
        <svg width="19" height="19" viewBox="0 0 24 24" fill="none" aria-hidden>
          <circle cx="12" cy="12" r="4.5" stroke="currentColor" strokeWidth="2" />
          <path
            d="M12 2v2.5M12 19.5V22M4.93 4.93l1.77 1.77M17.3 17.3l1.77 1.77M2 12h2.5M19.5 12H22M4.93 19.07l1.77-1.77M17.3 6.7l1.77-1.77"
            stroke="currentColor"
            strokeLinecap="round"
            strokeWidth="2"
          />
        </svg>
      ) : (
        <svg width="19" height="19" viewBox="0 0 24 24" fill="none" aria-hidden>
          <path
            d="M20.25 14.9A8.2 8.2 0 0 1 9.1 3.75 8.45 8.45 0 1 0 20.25 14.9Z"
            stroke="currentColor"
            strokeLinejoin="round"
            strokeWidth="2"
          />
        </svg>
      )}
    </button>
  );
}

export function App() {
  return (
    <div className="min-h-screen flex flex-col">
      <OfflineBanner />
      <header className="sticky top-0 z-40 border-b border-border bg-bg">
        <div className="mx-auto flex min-h-[72px] max-w-5xl items-center justify-between gap-4 px-4 py-3">
          <Link
            to="/"
            className="flex min-w-0 items-center gap-3 rounded-btn outline-none focus-visible:ring-2 focus-visible:ring-brand"
            aria-label="תמרורים תיאוריה — דף הבית"
          >
            <AppMark size={40} />
            <span className="flex flex-col leading-none gap-1">
              <span className="font-heading text-[20px] font-bold text-brand">
                תמרורים
              </span>
              <span className="hidden text-[12px] font-semibold text-text-muted sm:inline">
                לימוד תיאוריה מסודר
              </span>
            </span>
          </Link>

          <nav className="hidden items-center gap-1 md:flex" aria-label="ניווט ראשי">
            {navItems.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={({ isActive }) =>
                  cn(
                    "rounded-pill px-3.5 py-2 text-[14px] font-semibold transition-colors",
                    isActive
                      ? "bg-brand-tint text-brand"
                      : "text-text-muted hover:bg-surface-2 hover:text-text",
                  )
                }
              >
                {item.label}
              </NavLink>
            ))}
          </nav>

          <div className="flex shrink-0 items-center gap-2">
            <Link
              to="/manual"
              className="hidden h-10 items-center justify-center rounded-btn bg-brand px-4 text-[14px] font-semibold text-white shadow-soft hover:bg-brand-ink sm:inline-flex"
            >
              המשך ללמוד
            </Link>
            <div className="hidden lg:block">
              <LevantBy height={32} />
            </div>
            <ThemeToggle />
          </div>
        </div>
      </header>

      <main className="flex-1 mx-auto w-full max-w-5xl px-4 py-5 pb-24 sm:pb-10">
        <Outlet />
      </main>

      <nav className="fixed bottom-0 inset-x-0 z-40 border-t border-border bg-surface sm:hidden">
        <div className="mx-auto flex max-w-2xl">
          {navItems.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={({ isActive }) =>
                cn(
                  "flex-1 py-3 text-center text-[13px] font-semibold min-h-[44px]",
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
