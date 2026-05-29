# Plan — תמרורים Phase 2 (Exam Engine + Progress, local)

## Context

Phase 1 shipped the design system, Home/Study/Practice, a localStorage `ProgressStore`, and a pure
practice engine. **Phase 2** (SPEC §10) adds the paid-tier differentiators — all still local, no
backend:

1. **Exam simulation** (§4): a timed, locked mock test that mirrors the real Israeli theory exam's
   feel, with a results screen and per-category breakdown.
2. **Adaptive scheduler** (§4.1): a simplified SM-2 spaced-repetition scheme so practice favors the
   signs a user is weakest on.
3. **Weak Points deck** (§4.1): an auto-generated deck of the most-missed signs — the retention hook.
4. **Progress charts** (§7): accuracy-over-time, per-category mastery, and a streak heatmap.

Design constraint stays the same: pure, tested engine modules independent of UI/storage; all UI
token-driven and RTL-correct. `ProgressStore` and the engines stay swappable for Phase 3.

## New / changed files

```
app/src/engine/
  scheduler.ts        # SM-2 review + weighted session selection + weakPoints (pure)
  scheduler.test.ts
  exam.ts             # exam config constants, buildExam, gradeExam (pure)
  exam.test.ts
  stats.ts            # accuracyByWeek, activeDays heatmap, categoryMastery (pure)
  stats.test.ts
app/src/store/
  ProgressStore.ts    # + getAnswerEvents()
  localStorageStore.ts# implement getAnswerEvents()
  useProgress.ts      # recordAnswer uses scheduler.review; + useExamAttempts/useSaveExam/useAnswerEvents
app/src/data/types.ts # SignState += intervalDays (optional, defaulted)
app/src/components/
  AccuracyChart.tsx   # Recharts line chart, accuracy per week
  StreakHeatmap.tsx   # hand-rolled SVG/grid calendar of active days
  ExamTimer.tsx       # mm:ss countdown (tabular), auto-submit at 0
  QuestionNavGrid.tsx # jump-to-question grid with answered/flagged markers
app/src/routes/
  Exam.tsx            # config -> in-exam -> results
  WeakPoints.tsx      # top-K weak signs, practiced via shared question UI
  Home.tsx            # 4 mode cards + progress charts section (edit)
app/src/main.tsx      # add /exam, /weak routes (edit)
app/src/App.tsx       # bottom nav adds מבחן (edit)
```

## Design details

### Scheduler (`engine/scheduler.ts`, pure)
- `review(state, isCorrect, now): SignState` — simplified SM-2.
  - Correct: `correctStreak++`, `ease = min(ease + 0.1, 3.0)`, interval grows
    (1d → 3d → `round(prevInterval × ease)`), `dueAt = now + interval`.
  - Wrong: `correctStreak = 0`, `ease = max(1.3, ease − 0.2)`, `intervalDays = 0`, `dueAt = now`
    (immediately due → higher selection weight).
  - Always bump `totalSeen`/`totalCorrect`, set `lastSeen`.
- `selectionWeight(state, now)` — boosts: due (`dueAt ≤ now`), low mastery (`totalCorrect/totalSeen`),
  recent mistake (`correctStreak === 0 && totalSeen > 0`); mastered/known signs keep a small nonzero
  weight so a confidence sprinkle remains.
- `selectSession(signs, states, size, {rng})` — weighted draw without replacement.
- `weakPoints(signs, states, k)` — rank by `recentErrorRate × selectionWeight`, require `totalSeen > 0`,
  return top-K.

### Exam (`engine/exam.ts`, pure)
- `EXAM_CONFIG = { questionCount: 30, durationSec: 40 * 60, passThreshold: 26 }` — constants, tunable
  (verify against current regulations before launch; flagged in code comment).
- `buildExam(signs, rng)` → fixed array of questions (reuses `practice.buildQuestion`, normal
  difficulty, broad random coverage), options precomputed so they're stable across navigation.
- `gradeExam(questions, answers)` → `{ score, total, passed, breakdown, missed }` where `breakdown`
  is per-category `{correct,total}` and `missed` lists wrong/unanswered questions with the correct sign.

### Stats (`engine/stats.ts`, pure)
- `accuracyByWeek(events)` → `[{ weekStart, accuracy, count }]`.
- `activeDays(events, weeks)` → grid cells `{ date, count }` for the heatmap.
- `categoryMastery(signs, states)` → per-category `{mastered,total}` (shared with Home rings).

### Store
- Add `getAnswerEvents(): Promise<AnswerEvent[]>` to the interface + adapter (charts need raw events).
- `useProgress.recordAnswer` swaps its inline state update for `scheduler.review`.
- New hooks: `useExamAttempts`, `useSaveExam`, `useAnswerEvents`.

### UI
- **Exam route** — three states:
  - *Config:* explains rules (30 שאלות · 40 דקות · מעבר ב-26), big "התחל מבחן" button.
  - *In-exam:* one question per screen, countdown timer (auto-submit at 0), `QuestionNavGrid`,
    "סמן לעיון מאוחר" flag, prev/next, **no per-question feedback**.
  - *Results:* עבר/נכשל badge, score, time taken, per-category bars, list of missed signs with the
    correct meaning, and "תרגל את הטעויות" → seeds Weak Points and routes to `/weak`.
- **Weak Points route** — pulls `weakPoints(...)`; reuses the practice question UI to drill them;
  friendly empty state ("אין עדיין נקודות תורפה — תרגל קצת!") when there's nothing yet.
- **Home** — mode cards become the SPEC §2.5 four: לימוד · תרגול · מבחן סימולציה · נקודות תורפה.
  Add a "התקדמות" section: `AccuracyChart` + `StreakHeatmap` (category rings already present).
- **Practice** — session selection switches to `scheduler.selectSession` (adaptive), keeping the
  רגיל/קשה toggle.
- Bottom nav adds מבחן; Weak Points reached from its Home card and from exam results.

## Verification

- `npm test` — scheduler, exam, stats, and existing practice tests all green.
- `npm run build` — type-checks and builds clean; `validate-signs` still passes.
- `npm run dev` + browser drive (mobile viewport):
  - Run an exam: timer counts down, flag + nav grid work, no mid-exam feedback, results show
    pass/fail + breakdown + missed list; attempt persists (`tamrurim.examAttempts`).
  - "תרגל את הטעויות" populates Weak Points and the deck drills those signs.
  - Practice now favors weak/unseen signs (adaptive); answering updates `ease`/`dueAt` in storage.
  - Home shows accuracy chart + streak heatmap reflecting recorded activity; charts handle the
    empty state gracefully.
