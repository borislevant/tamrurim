# תמרורים — Product & Design Spec for Claude Code

> **Purpose of this document:** A complete build specification for an Israeli road-sign
> learning app (`תמרורים`) used to prepare for the driving theory test (מבחן תאוריה).
> This is written to be pasted directly into Claude Code as the source of truth.
> Build in phases, in order. Each phase is independently shippable.

---

## 0. Context & Goals

The current app is a static GitHub Pages site that drills Israeli road signs
(לוח התמרורים תשע״א-2010) in two modes: **study** (לימוד) and **practice/test** (תרגול).
It currently has no design polish, no persistence, and no monetization path.

**This spec rebuilds it into a marketable freemium product.** Three pillars:

1. **A distinctive, trustworthy visual design** that feels like a real product, not a hobby project.
2. **A personalized exam engine** with adaptive difficulty and a real mock-test mode.
3. **Progress tracking with accounts** so data syncs across devices and subscriptions can be sold.

**Target user:** Israeli theory-test candidates, mostly 16–24, on mobile, Hebrew-first, RTL.
**Primary KPI:** practice-question completion rate and 7-day return rate.

---

## 1. Tech Stack

Keep it boring and robust. The current site is static; we are introducing a backend.

- **Frontend:** React + Vite + TypeScript. Tailwind CSS for styling.
- **Routing:** React Router. RTL by default (`dir="rtl"` on `<html>`, `lang="he"`).
- **State:** React Query (server state) + Zustand or Context (local UI state).
- **Backend:** Supabase (Postgres + Auth + Row Level Security). This gives us
  email/Google auth, a database, and a generous free tier with almost no server code.
  - Rationale: a single managed service covers auth, DB, and sync. Avoids running our own server.
- **Hosting:** Frontend stays static-friendly (Vercel/Netlify/Cloudflare Pages). Supabase is the API.
- **PWA:** Installable, offline-capable for study mode (sign images cached). Keep the existing offline ambition.
- **Payments (Phase 4 only):** Paddle or Lemon Squeezy as merchant-of-record (handles Israeli VAT/מע״מ
  and global cards without a company merchant account). Stripe is an alternative if a business entity exists.

> If a backend is undesirable at first, build Phase 1–2 against a `localStorage` adapter behind a
> `StorageProvider` interface, then swap to Supabase in Phase 3 without touching UI code. **Design the
> data layer as an interface from day one** (see §6).

---

## 2. Design System

The single most important upgrade. Goal: looks like a polished consumer app, not a school project.

### 2.1 Direction & Personality
Confident, calm, modern. Road-sign content is inherently colorful and busy, so **the UI chrome must
be quiet** to let the signs be the heroes. Think: a clean studio wall on which bright signs are mounted.
Avoid generic "AI startup" gradients and purple. Avoid dark-by-default — most candidates study in
daylight on phones; offer dark mode as a toggle, not the default.

### 2.2 Color Tokens
Light theme is the default. Provide a dark theme via CSS variables / Tailwind `dark:`.

```
/* Brand & neutrals — light theme */
--bg            #FBFBF9   /* warm off-white, not pure white — feels premium, less clinical */
--surface       #FFFFFF   /* cards */
--surface-2     #F2F1EC   /* subtle insets, skeletons */
--border        #E5E3DC
--text          #1A1A17   /* near-black, warm */
--text-muted    #6B6862

--brand         #1E5DDB   /* a single confident blue — road/official feel, trustworthy */
--brand-ink     #163F94   /* pressed/hover */
--brand-tint    #E8F0FE   /* selected option background */

--success       #1F9D55   /* correct answer */
--success-tint  #E3F5EA
--danger        #D93838   /* wrong answer */
--danger-tint   #FBE6E6
--warn          #E0A106

/* Dark theme */
--bg            #14161A
--surface       #1C1F25
--surface-2     #23272E
--border        #2E333B
--text          #F2F3F5
--text-muted    #9AA0A8
--brand         #4E86FF
--brand-tint    #1A2740
```

Semantic usage only — components reference `--success`, never raw hex. Never hardcode colors in components.

### 2.3 Typography
- Hebrew UI font: **Heebo** or **Assistant** (both excellent, free, RTL-native, on Google Fonts).
  Default to **Assistant** for body, **Heebo** for numerals/headings if you want contrast; otherwise one family.
- Numbers (scores, timers) use **tabular figures** (`font-variant-numeric: tabular-nums`) so they don't jitter.
- Scale (mobile-first): display 28/700, h1 22/700, h2 18/600, body 16/400, small 14/400, caption 13/400.
- Generous line-height (1.5 body) and never let Hebrew text get cramped.

### 2.4 Spacing, Radius, Shadow
- 8px spacing grid. Touch targets ≥ 44px.
- Radius: cards 16px, buttons 12px, sign tiles 12px, pills 999px.
- Shadows: soft and low. `0 1px 2px rgba(0,0,0,.04), 0 4px 16px rgba(0,0,0,.06)`. No harsh borders + shadow together.
- Motion: 150–250ms ease-out. Answer feedback animates (correct: gentle scale + green wash; wrong: short shake + red wash). Respect `prefers-reduced-motion`.

### 2.5 Key Screens (layout intent)

**Home / Dashboard**
- Top: greeting + the user's headline stat ("דיוק כללי 82%") as a big number.
- A prominent **"המשך תרגול"** primary CTA.
- A row of mode cards: לימוד · תרגול · מבחן סימולציה · נקודות תורפה.
- A compact progress strip: streak (🔥 days), signs mastered / total, today's questions.
- Below: category grid (אזהרה, איסור, הוריה, הדרכה …) each with a small mastery ring.

**Study (לימוד)**
- Browsable grid of sign cards by category. Tap a sign → detail sheet with the official meaning,
  the category, and "סמן כידוע / לחזרה". Search + filter by category.
- Big, crisp sign image with subtle frame. Meaning text large and readable.

**Practice (תרגול)**
- One question per screen: the sign image (or, in reverse mode, the meaning text) + 4 options.
- Immediate feedback with explanation. Progress bar at top. "השאלה הבאה" advances.
- Difficulty toggle: רגיל / קשה (hard = distractor options chosen from visually/semantically similar signs).

**Exam Simulation (מבחן סימולציה)** — see §4.
- Locked layout mimicking the real test: fixed question count, countdown timer, no immediate feedback,
  results screen at the end (עבר/נכשל + breakdown).

**Weak Points (נקודות תורפה)**
- Auto-generated deck of the signs the user gets wrong most. The retention hook.

### 2.6 Empty/Loading/Error States
Every async surface needs: skeleton loaders (not spinners), a friendly empty state with an action,
and an offline banner that does not block study mode.

> **Before writing component code, read the `frontend-design` skill and follow its tokens/constraints.**

---

## 3. Sign Data Model

The current bug ("0 תמרורים במאגר") is because images weren't downloaded. Fix this properly:

- Ship sign metadata as a versioned JSON file in the repo (`/data/signs.v1.json`), not fetched at runtime
  from a script. Each sign:

```json
{
  "id": "W-101",
  "category": "warning",        // warning | prohibition | mandatory | guidance | info
  "categoryHe": "אזהרה",
  "image": "/signs/w-101.svg",  // prefer SVG; fall back to optimized WebP
  "name": "עיקול חד שמאלה",
  "meaning": "אזהרה מפני עיקול חד שמאלה...",
  "tags": ["curve", "left"],
  "similarTo": ["W-102", "W-103"]   // used to build hard-mode distractors
}
```

- **`similarTo` is critical** for hard mode and for the adaptive engine. Populate it per sign.
- Store images as SVG where possible (Israeli signs are vector shapes → tiny, crisp at any size, offline-friendly).
- Precache all sign assets in the service worker so study mode works fully offline.
- Validate at build time that every `image` path exists and every `similarTo` id resolves.

---

## 4. Exam Simulation Engine

Mirror the real Israeli theory exam's *feel* (not its exact question bank, which is regulated):

- **Config:** N questions (default 30), per-test timer (default 40 min), pass threshold (default 26/30 ≈ 87%
  — make these constants so they can be tuned to match current regulations; verify the real numbers before launch).
- **Flow:** present questions one at a time, allow "סמן לעיון מאוחר" (flag for review), allow navigation
  between questions, **no per-question feedback during the test**.
- **Results screen:** pass/fail badge, score, time taken, per-category breakdown, and a list of every
  missed question with the correct answer + explanation. One-tap "תרגל את הטעויות" → feeds Weak Points.
- Persist each completed exam as an attempt record (see §6) for the progress charts.

### 4.1 Adaptive / Personalized Practice
This is the paid differentiator. Implement a lightweight spaced-repetition scheme per sign:

- Track per-sign mastery state: `{ signId, correctStreak, totalSeen, totalCorrect, lastSeen, dueAt, ease }`.
- Use a simplified SM-2: on correct, increase interval (ease-weighted); on wrong, reset interval and
  raise the sign's selection weight.
- Practice session selection = weighted draw favoring: (a) signs that are `dueAt <= now`,
  (b) low mastery, (c) recent mistakes. Mix in a small % of well-known signs to keep confidence.
- "Weak Points" deck = top-K signs by (recent error rate × selection weight).
- Keep the algorithm in a single pure module (`engine/scheduler.ts`) with unit tests, independent of UI and storage.

---

## 5. Accounts & Sync

- **Auth:** Supabase Auth with Email magic-link + Google. Hebrew UI copy.
- **Guest mode:** the app fully works without an account, persisting to `localStorage`.
  On first sign-up, **migrate the guest's local progress into their account** (one-time merge).
  This removes friction and protects early progress — a known conversion booster.
- **Sync:** on login, server state is the source of truth; merge by most-recent-write per record.
- **Privacy:** store only what's needed (progress + attempts). No PII beyond auth email.
  Add a plain-Hebrew privacy note. (Israeli data-protection law applies — keep it minimal.)

---

## 6. Data Layer (interface-first)

Define one interface so Phase 1 (local) and Phase 3 (Supabase) share UI code:

```ts
interface ProgressStore {
  getSignStates(): Promise<Record<string, SignState>>;
  upsertSignState(s: SignState): Promise<void>;
  recordAnswer(a: AnswerEvent): Promise<void>;     // append-only event
  getExamAttempts(): Promise<ExamAttempt[]>;
  saveExamAttempt(a: ExamAttempt): Promise<void>;
  getStats(): Promise<UserStats>;                  // derived: accuracy, streak, mastered count
}
```

Supabase tables (Phase 3), all protected by Row Level Security keyed to `auth.uid()`:

```
profiles(id uuid pk, created_at, display_name, plan text default 'free')
sign_states(user_id, sign_id, correct_streak, total_seen, total_correct,
            last_seen, due_at, ease, primary key (user_id, sign_id))
answer_events(id, user_id, sign_id, mode, is_correct, created_at)
exam_attempts(id, user_id, score, total, passed, duration_sec, breakdown jsonb, created_at)
```

`UserStats` (accuracy over time, streak, mastery %) is computed from `answer_events` + `sign_states`
— either a Postgres view or client-side aggregation.

---

## 7. Progress & Analytics UI

- **Dashboard stats:** overall accuracy, current streak, signs mastered / total, questions answered today.
- **Accuracy-over-time line chart** (per week). **Per-category mastery** as small rings or bars.
- **Streak** with a simple calendar heatmap of active days.
- All numbers use tabular figures; charts are simple and legible, not flashy.
- Charts: a tiny lib (e.g. Recharts) or hand-rolled SVG. Keep bundle small.

---

## 8. Monetization Hooks (build the seams now, charge in Phase 4)

Free tier (drives traffic): full study mode, basic practice, limited exam simulations (e.g. 1/day).
Premium (₪19–39 one-time **or** ₪9–15/mo): unlimited exam sims, Weak Points adaptive deck,
full progress history & charts, cross-device sync.

- Gate premium features behind a single `useEntitlements()` hook returning `{ plan, can(feature) }`.
- Components ask `can('weakPoints')` etc. — never check `plan` directly. This makes pricing experiments trivial.
- Add a tasteful upsell sheet (not a nag wall) when a free user hits a gated feature.
- **B2B seam:** allow a future "school/instructor" plan — keep entitlements server-driven so org licenses are possible.

---

## 9. Accessibility & Quality Bar

- Full keyboard navigation; visible focus rings; ARIA on options (radiogroup semantics).
- Color is never the only signal for correct/wrong — add an icon (✓ / ✗) and text.
- Contrast meets WCAG AA against the chosen tokens.
- Respect `prefers-reduced-motion` and `prefers-color-scheme`.
- RTL correctness everywhere (mirrored icons where directional, logical CSS properties `margin-inline` etc.).
- Lighthouse: PWA installable, performance ≥ 90 on mobile.

---

## 10. Build Phases (do in order)

**Phase 1 — Design + core loop (local).** New design system, Home, Study, Practice with hard mode,
local persistence via `ProgressStore` (localStorage adapter). Fix the sign-data loading bug for good.
Ship this — it already looks like a real product.

**Phase 2 — Exam engine + progress.** Mock-test mode (§4), adaptive scheduler (§4.1), Weak Points deck,
dashboard charts (§7). Still local.

**Phase 3 — Accounts + sync.** Supabase auth, schema + RLS (§6), guest→account migration, cross-device sync.

**Phase 4 — Monetization.** Entitlements (§8), upsell UI, Paddle/Lemon Squeezy integration, free-tier limits.

Each phase: keep `ProgressStore` and `engine/scheduler.ts` pure and tested so later phases don't churn the UI.

---

## 11. First Tasks for Claude Code

1. Scaffold Vite + React + TS + Tailwind, RTL, fonts (Assistant/Heebo), color tokens as CSS variables.
2. Implement the design system primitives: Button, Card, Pill, OptionButton, SignTile, StatBig, ProgressRing, Sheet.
3. Build `/data/signs.v1.json` schema + a loader + build-time validation; fix the image-loading bug.
4. Implement `ProgressStore` interface + localStorage adapter.
5. Build Home, Study, Practice (normal + hard) against the store.
6. Add PWA manifest + service worker precaching sign assets.

> Read the `frontend-design` skill before step 2. Keep components token-driven and RTL-correct.
