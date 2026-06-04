import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import { Card } from "@/components/Card";
import { ProgressRing } from "@/components/ProgressRing";
import { Skeleton } from "@/components/Skeleton";
import { AccuracyChart } from "@/components/AccuracyChart";
import { StreakHeatmap } from "@/components/StreakHeatmap";
import { CATEGORIES, CATEGORY_ORDER, SIGNS } from "@/data/signs";
import { MANUAL_INDEX } from "@/data/manual";
import { QUESTIONS } from "@/data/questions";
import { cn } from "@/lib/cn";
import { MASTERY_STREAK } from "@/store/localStorageStore";
import {
  useAnswerEvents,
  useExamAttempts,
  useManualLessonProgress,
  useQuestionAnswerEvents,
  useSignStates,
  useStats,
} from "@/store/useProgress";

const MODE_CARDS = [
  {
    to: "/manual",
    step: "01",
    title: "לימוד",
    sub: "שיעורים מסודרים עם הסברים ומקורות",
    action: "המשך ללמוד",
  },
  {
    to: "/study",
    step: "02",
    title: "תמרורים",
    sub: "היכרות חזותית וסימון מה כבר ידוע",
    action: "לוח תמרורים",
  },
  {
    to: "/theory",
    step: "03",
    title: "שאלות",
    sub: "תרגול ממאגר שאלות התיאוריה הרשמי",
    action: "תרגל שאלות",
  },
  {
    to: "/exam",
    step: "04",
    title: "מבחנים",
    sub: "סימולציה מלאה: 30 שאלות ב-40 דקות",
    action: "פתח מבחן",
  },
];

function greeting(): string {
  const h = new Date().getHours();
  if (h < 12) return "בוקר טוב";
  if (h < 18) return "צהריים טובים";
  return "ערב טוב";
}

export function Home() {
  const stats = useStats();
  const signStates = useSignStates();
  const answerEvents = useAnswerEvents();
  const questionAnswerEvents = useQuestionAnswerEvents();
  const manualProgress = useManualLessonProgress();
  const examAttempts = useExamAttempts();

  const completedLessons = Object.values(manualProgress.data ?? {}).filter(
    (lesson) => Boolean(lesson.completedAt),
  ).length;
  const studyRatio = MANUAL_INDEX.lesson_count
    ? completedLessons / MANUAL_INDEX.lesson_count
    : 0;

  const nextLesson =
    MANUAL_INDEX.lessons.find(
      (lesson) => !manualProgress.data?.[lesson.lesson_id]?.completedAt,
    ) ?? MANUAL_INDEX.lessons[0];

  const masteredCount = stats.data?.masteredCount ?? 0;
  const totalSigns = stats.data?.totalSigns ?? SIGNS.length;
  const signsRatio = totalSigns ? masteredCount / totalSigns : 0;

  const theoryEvents = questionAnswerEvents.data ?? [];
  const answeredQuestionIds = new Set(theoryEvents.map((event) => event.signId));
  const correctTheory = theoryEvents.filter((event) => event.isCorrect).length;
  const questionAccuracy = theoryEvents.length
    ? correctTheory / theoryEvents.length
    : 0;
  const questionCoverage = QUESTIONS.length
    ? answeredQuestionIds.size / QUESTIONS.length
    : 0;

  const attempts = examAttempts.data ?? [];
  const latestExam = attempts.at(-1);
  const examRatio = latestExam ? latestExam.score / latestExam.total : 0;

  const overallRatio =
    studyRatio * 0.4 + signsRatio * 0.25 + questionCoverage * 0.2 + examRatio * 0.15;

  const masteredByCat = (cat: string) => {
    const states = signStates.data ?? {};
    const inCat = SIGNS.filter((s) => s.category === cat);
    const mastered = inCat.filter((s) => {
      const st = states[s.id];
      return st && (st.known || st.correctStreak >= MASTERY_STREAK);
    }).length;
    return { mastered, total: inCat.length };
  };

  const weakestCategories = CATEGORY_ORDER.map((cat) => {
    const progress = masteredByCat(cat);
    const ratio = progress.total ? progress.mastered / progress.total : 0;
    return { cat, ...progress, ratio };
  })
    .sort((a, b) => a.ratio - b.ratio)
    .slice(0, 3);

  const loadingDashboard =
    stats.isLoading ||
    signStates.isLoading ||
    manualProgress.isLoading ||
    questionAnswerEvents.isLoading ||
    examAttempts.isLoading;

  return (
    <div className="flex flex-col gap-7">
      <section className="grid gap-4 lg:grid-cols-[1.2fr_0.8fr]">
        <Card className="overflow-hidden bg-surface">
          <div className="grid gap-5 p-5 sm:p-6 md:grid-cols-[auto_1fr] md:items-center">
            <div className="flex justify-center md:justify-start">
              {loadingDashboard ? (
                <Skeleton className="h-[132px] w-[132px] rounded-pill" />
              ) : (
                <ProgressRing
                  value={overallRatio}
                  size={132}
                  stroke={11}
                  label={`${Math.round(overallRatio * 100)}%`}
                />
              )}
            </div>
            <div className="min-w-0 text-center md:text-right">
              <p className="text-[14px] font-semibold text-text-muted">
                {greeting()}
              </p>
              <h1 className="mt-1 font-heading text-[28px] font-bold leading-tight sm:text-[34px]">
                לוח התקדמות אישי
              </h1>
              <p className="mt-2 text-[15px] leading-relaxed text-text-muted">
                מתחילים בלימוד, מחזקים תמרורים, מתרגלים שאלות ורק אז ניגשים למבחן.
              </p>
              <div className="mt-5 flex flex-col gap-3 sm:flex-row">
                <ActionLink
                  to={nextLesson ? `/manual/${nextLesson.lesson_id}` : "/manual"}
                  className="flex-1"
                >
                  המשך ללמוד
                </ActionLink>
                <ActionLink to="/theory" variant="secondary" className="flex-1">
                  תרגל שאלות
                </ActionLink>
              </div>
            </div>
          </div>
          <div className="border-t border-border bg-surface-2 px-5 py-4 sm:px-6">
            <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
              <span className="text-[13px] font-semibold text-text-muted">
                השיעור הבא
              </span>
              <Link
                to={nextLesson ? `/manual/${nextLesson.lesson_id}` : "/manual"}
                className="font-heading text-[17px] font-semibold text-text hover:text-brand"
              >
                {nextLesson?.title ?? "פתח את המדריך"}
              </Link>
            </div>
          </div>
        </Card>

        <Card className="p-4 sm:p-5">
          <h2 className="font-heading text-[18px] font-semibold">
            תמונת מצב
          </h2>
          <div className="mt-4 grid grid-cols-2 gap-3">
            <DashboardMetric
              label="שיעורים"
              value={`${completedLessons}/${MANUAL_INDEX.lesson_count}`}
              sub={`${Math.round(studyRatio * 100)}% הושלמו`}
            />
            <DashboardMetric
              label="תמרורים"
              value={`${masteredCount}/${totalSigns}`}
              sub={`${Math.round(signsRatio * 100)}% ידועים`}
            />
            <DashboardMetric
              label="דיוק שאלות"
              value={`${Math.round(questionAccuracy * 100)}%`}
              sub={`${theoryEvents.length} תשובות`}
            />
            <DashboardMetric
              label="מבחן אחרון"
              value={latestExam ? `${latestExam.score}/${latestExam.total}` : "עדיין לא"}
              sub={latestExam ? (latestExam.passed ? "עבר" : "דורש חיזוק") : "בסוף המסלול"}
            />
          </div>
        </Card>
      </section>

      <section>
        <div className="mb-3 flex items-end justify-between gap-3">
          <div>
            <h2 className="font-heading text-[20px] font-semibold">
              מסלול הלמידה
            </h2>
            <p className="text-[14px] text-text-muted">
              הסדר המומלץ: לימוד, תמרורים, שאלות, מבחנים.
            </p>
          </div>
        </div>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {MODE_CARDS.map((card, index) => (
            <Link key={card.to} to={card.to}>
              <Card
                interactive
                className={[
                  "h-full p-4",
                  index === 0 ? "border-brand bg-brand-tint" : "",
                ].join(" ")}
              >
                <div className="flex items-start justify-between gap-3">
                  <span className="tabular text-[13px] font-bold text-brand">
                    {card.step}
                  </span>
                  <span className="h-2.5 w-2.5 rounded-pill bg-brand" />
                </div>
                <h3 className="mt-4 font-heading text-[20px] font-bold">
                  {card.title}
                </h3>
                <p className="mt-1 min-h-[42px] text-[14px] leading-relaxed text-text-muted">
                  {card.sub}
                </p>
                <p className="mt-4 text-[13px] font-semibold text-brand">
                  {card.action}
                </p>
              </Card>
            </Link>
          ))}
        </div>
      </section>

      <div className="grid gap-3 sm:grid-cols-2">
        <Link to="/practice">
          <Card interactive className="p-4">
            <p className="font-heading text-[17px] font-semibold">
              תרגול תמרורים מהיר
            </p>
            <p className="mt-1 text-[14px] text-text-muted">
              סבב קצר לזיהוי פירוש התמרור.
            </p>
          </Card>
        </Link>
        <Link to="/weak">
          <Card interactive className="p-4">
            <p className="font-heading text-[17px] font-semibold">
              נקודות תורפה
            </p>
            <p className="mt-1 text-[14px] text-text-muted">
              חזרה ממוקדת על תמרורים שמתבלבלים בהם.
            </p>
          </Card>
        </Link>
      </div>

      <Card className="grid grid-cols-3 divide-x divide-x-reverse divide-border p-4 text-center">
        <div className="px-2">
          <div className="tabular font-heading text-[24px] font-bold">
            {stats.data?.streakDays ?? 0}
          </div>
          <div className="text-[12px] text-text-muted">רצף ימים</div>
        </div>
        <div className="px-2">
          <div className="tabular font-heading text-[24px] font-bold">
            {stats.data?.answeredToday ?? 0}
          </div>
          <div className="text-[12px] text-text-muted">היום</div>
        </div>
        <div className="px-2">
          <div className="tabular font-heading text-[24px] font-bold">
            {Math.round((stats.data?.accuracy ?? 0) * 100)}%
          </div>
          <div className="text-[12px] text-text-muted">דיוק תמרורים</div>
        </div>
      </Card>

      <section>
        <h2 className="mb-3 font-heading text-[18px] font-semibold">מגמות</h2>
        <Card className="p-4 flex flex-col gap-5">
          <div>
            <p className="text-text-muted text-[13px] mb-1">דיוק לאורך זמן</p>
            {answerEvents.isLoading ? (
              <Skeleton className="h-44 w-full" />
            ) : (
              <AccuracyChart events={answerEvents.data ?? []} />
            )}
          </div>
          <div>
            <p className="text-text-muted text-[13px] mb-2">ימי פעילות</p>
            {answerEvents.isLoading ? (
              <Skeleton className="h-16 w-full" />
            ) : (
              <StreakHeatmap events={answerEvents.data ?? []} />
            )}
          </div>
        </Card>
      </section>

      <section>
        <div className="mb-3 flex items-center justify-between gap-3">
          <h2 className="font-heading text-[18px] font-semibold">
            קטגוריות תמרורים
          </h2>
          <span className="text-[13px] text-text-muted">
            קודם לחזק: {weakestCategories.map((item) => CATEGORIES[item.cat]).join(", ")}
          </span>
        </div>
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-3">
          {CATEGORY_ORDER.map((cat) => {
            const { mastered, total } = masteredByCat(cat);
            const ratio = total ? mastered / total : 0;
            return (
              <Link key={cat} to={`/study?cat=${cat}`}>
                <Card interactive className="flex items-center gap-3 p-3">
                  <ProgressRing
                    value={ratio}
                    label={`${Math.round(ratio * 100)}`}
                  />
                  <div className="min-w-0">
                    <p className="truncate text-[14px] font-semibold">
                      {CATEGORIES[cat]}
                    </p>
                    <p className="tabular text-[12px] text-text-muted">
                      {mastered}/{total}
                    </p>
                  </div>
                </Card>
              </Link>
            );
          })}
        </div>
      </section>
    </div>
  );
}

function DashboardMetric({
  label,
  value,
  sub,
}: {
  label: string;
  value: string;
  sub: string;
}) {
  return (
    <div className="rounded-tile border border-border bg-surface-2 p-3">
      <p className="text-[12px] font-semibold text-text-muted">{label}</p>
      <p className="tabular mt-1 font-heading text-[22px] font-bold leading-none">
        {value}
      </p>
      <p className="mt-2 truncate text-[12px] text-text-muted">{sub}</p>
    </div>
  );
}

function ActionLink({
  to,
  children,
  className,
  variant = "primary",
}: {
  to: string;
  children: ReactNode;
  className?: string;
  variant?: "primary" | "secondary";
}) {
  return (
    <Link
      to={to}
      className={cn(
        "inline-flex h-14 min-h-[44px] items-center justify-center rounded-btn px-6 text-[18px] font-semibold transition-colors duration-200 ease-out-soft",
        variant === "primary"
          ? "bg-brand text-white shadow-soft hover:bg-brand-ink"
          : "border border-border bg-surface text-text hover:bg-surface-2",
        className,
      )}
    >
      {children}
    </Link>
  );
}
