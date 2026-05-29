# Plan — תמרורים Phase 1 (Design + Core Loop, local)

> **Status: SHIPPED.** The new app lives in `app/`; the legacy static site is archived in `legacy/`.

## Context

The repo held a legacy vanilla-JS static site (`index.html`, `app.js`, `signs.js`,
196 SVGs in `signs/`, `manifest.json`, `sw.js`) that drilled Israeli road signs. It had no design
polish, no persistence, and a known "0 תמרורים במאגר" bug rooted in runtime image fetching.

`SPEC.md` rebuilds it into a marketable freemium product across 4 phases. **This plan covers
Phase 1 only** (§10): a new design system, Home/Study/Practice screens, a hard mode, local
persistence behind a `ProgressStore` interface, a permanent fix for sign-data loading, and PWA
precaching. Phase 1 is independently shippable and needs no backend or external accounts.

Decisions locked with the user:
- **Scope:** Phase 1 only.
- **`similarTo`:** auto-generated heuristically by a migration script (same category + numeric-code
  proximity), hand-tunable later. Not a manual-curation blocker.
- **Legacy:** scaffold a fresh `app/`; move the legacy static files into `legacy/` for reference.

> Note: `SPEC.md` §2.6/§11 tell us to read a `frontend-design` skill before building components.
> That skill is **not available** in this environment, so the design source of truth is SPEC.md §2
> (the explicit color tokens, typography, spacing, radius, shadow, and motion rules). All components
> must be token-driven (reference CSS variables, never raw hex) and RTL-correct.

## Existing assets reused (not rebuilt from scratch)

- **`signs.js`** — 196 signs, shape `{ code, cat, name, desc }`. Source of truth for migration.
- **`signs/*.svg`** — 196 vector assets named `{code}.svg`, 1:1 with sign codes (incl. suffixes like
  `112L`, `127a`, `601b`). Copied into `app/public/signs/` verbatim.
- **7 categories** already defined: `warning` (אזהרה והתראה), `mandatory` (הוריה),
  `priority` (זכות קדימה), `prohibition` (איסורים והגבלות), `publicTransport` (תחבורה ציבורית),
  `info` (מודיעין והדרכה), `workZone` (תמרורים באתר עבודה).
- **`app.js` quiz logic** — distractor selection (same-category for hard, any-category for normal),
  immediate feedback, explanation. Ported into the new Practice engine.

> SPEC §3 uses a 5-category enum (warning/prohibition/mandatory/guidance/info). The legacy data has
> 7 categories. **Kept the existing 7** — they're richer and already map to the assets. The JSON
> `category` field uses the 7 legacy ids; `categoryHe` carries the Hebrew label.

## Structure (Phase 1)

```
legacy/                         # archived: index.html, app.js, signs.js, sw.js, manifest.json, download_signs.py, icons
app/
  index.html                    # dir="rtl" lang="he", font preconnect
  vite.config.ts                # React + vite-plugin-pwa (precache signs)
  tailwind.config.ts            # tokens wired to CSS variables; no arbitrary colors
  postcss.config.js
  tsconfig*.json
  package.json
  public/
    signs/*.svg                 # 196 copied assets
    icons (192/512/maskable)
  data/
    signs.v1.json               # generated, versioned, committed
  scripts/
    migrate-signs.mjs           # signs.js -> signs.v1.json (+ heuristic similarTo)
    validate-signs.mjs          # asserts every image exists + every similarTo id resolves
  src/
    main.tsx, App.tsx
    index.css                   # CSS variables (light + dark), font-face, resets
    styles/tokens.css           # color/space/radius/shadow tokens (light + dark)
    routes/                     # Home, Study, Practice (React Router, RTL)
    components/                 # Button, Card, Pill, OptionButton, SignTile, SignImage, StatBig, ProgressRing, Sheet, Skeleton, OfflineBanner
    data/
      signs.ts                  # typed loader: import signs.v1.json, Zod-validate, expose Sign[]/by-id/by-category
      types.ts                  # Sign, SignState, AnswerEvent, ExamAttempt, UserStats
    engine/
      practice.ts               # question + distractor builder (normal/hard), pure
      practice.test.ts
    store/
      ProgressStore.ts          # interface (SPEC §6)
      localStorageStore.ts      # Phase 1 adapter
      useProgress.ts            # React Query binding
    theme/
      useTheme.ts               # light default, dark toggle, respects prefers-color-scheme
```

## Execution steps

1. **Archive legacy.** `git mv` root `index.html`, `app.js`, `signs.js`, `sw.js`, `manifest.json`,
   `download_signs.py`, and the three `icon-*.png` into `legacy/`. Keep `SPEC.md`/`README.md` at root.

2. **Scaffold Vite + React + TS + Tailwind** in `app/` (SPEC §11.1). Install deps per §1:
   `react-router-dom`, `tailwindcss`/`postcss`/`autoprefixer`, `@tanstack/react-query`, `zustand`,
   `zod`, `recharts`, `vite-plugin-pwa` + `workbox-*`, plus `vitest` for the engine tests.
   Configure `index.html` with `dir="rtl"`, `lang="he"`, and Google Fonts (Assistant body, Heebo
   headings/numerals) via preconnect.

3. **Migrate sign data (fixes the loading bug for good — SPEC §3).**
   - Copy `signs/*.svg` → `app/public/signs/`.
   - `scripts/migrate-signs.mjs`: read legacy `signs.js`, emit `app/data/signs.v1.json` where
     each record is `{ id, category, categoryHe, image: "/signs/{code}.svg", name, meaning, tags, similarTo }`.
     `id` = code; `meaning` = desc. **Heuristic `similarTo`:** for each sign, pick up to ~4 others in
     the same `category` with the nearest numeric code value (strip letter suffix for the compare).
   - The data is shipped as a committed JSON file imported at build time — **never fetched at runtime**.
     This is the permanent fix for "0 תמרורים במאגר".
   - `scripts/validate-signs.mjs` wired into `npm run build` (prebuild): fails the build if any
     `image` path is missing on disk or any `similarTo` id doesn't resolve to a known sign.

4. **Design tokens (SPEC §2.2–2.4).** Light + dark CSS variables in `styles/tokens.css`
   (exact hex from §2.2), mapped in `tailwind.config.ts` so utilities resolve to `var(--brand)` etc.
   Base layer: `tabular-nums`, 1.5 body line-height, 8px spacing grid, radii (cards 16 / buttons 12 /
   tiles 12 / pills 999), soft low shadows, motion 150–250ms ease-out gated by `prefers-reduced-motion`.
   `useTheme` defaults to light, offers a dark toggle, honors `prefers-color-scheme`.

5. **Design-system primitives (SPEC §11.2).** `Button, Card, Pill, OptionButton, SignTile, StatBig,
   ProgressRing, Sheet`, plus `Skeleton` and `OfflineBanner` for state coverage (§2.6). Token-driven,
   RTL-correct (logical properties), ≥44px touch targets, radiogroup ARIA + visible focus.

6. **Data layer (SPEC §6, §11.4).** `ProgressStore` interface exactly as in §6. `localStorageStore.ts`
   (namespaced keys, append-only `answer_events`, client-side derived `getStats`). Exposed via
   `useProgress` (React Query). UI talks only to the interface.

7. **Practice engine (pure, tested).** `engine/practice.ts` builds a question: correct sign + 3
   distractors. **Normal** = any category; **Hard** = `similarTo` (fall back to same-category, then
   any). Mirrors legacy `app.js`. Unit tests for distractor count, uniqueness, hard-vs-normal sourcing.

8. **Screens (SPEC §2.5, §11.5).**
   - **Home/Dashboard:** greeting + headline accuracy, primary "המשך תרגול" CTA, mode cards,
     progress strip (streak / mastered / today), category grid with mastery rings.
   - **Study (לימוד):** grid of SignTiles, search + category filter, tap → detail Sheet
     (big image, meaning, category, "סמן כידוע / לחזרה" writing to the store).
   - **Practice (תרגול):** one question per screen, 4 options, top progress bar, immediate feedback
     (✓/✗ icon + text + color wash + animation), explanation, "השאלה הבאה", רגיל/קשה toggle.
   - All async surfaces: skeleton loaders, empty states, non-blocking offline banner.

9. **PWA (SPEC §11.6).** `vite-plugin-pwa` (autoUpdate) generates the manifest (Hebrew, RTL, icons)
   and precaches the app shell + all 196 sign SVGs so Study works fully offline.

## Verification (all passed)

- `npm run build` succeeds and `validate-signs.mjs` passes (196 signs; images + similarTo resolve).
- `npm test` green (5 engine tests).
- `npm run dev` + in-browser drive: Study renders all 196 signs (no "0 תמרורים"); detail Sheet opens
  and "סמן כידוע" persists across reload; Practice records answers with ✓/✗ feedback and explanation;
  Home stats update live; dark mode tokens switch; router navigation works.
- PWA: build precaches 209 entries (shell + 196 SVGs + icons). Live offline test is best run against
  `npm run preview` (the service worker is production-only).
