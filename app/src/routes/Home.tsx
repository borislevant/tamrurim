import { Link } from "react-router-dom";
import { Card } from "@/components/Card";
import { StatBig } from "@/components/StatBig";
import { ProgressRing } from "@/components/ProgressRing";
import { Button } from "@/components/Button";
import { Skeleton } from "@/components/Skeleton";
import { AccuracyChart } from "@/components/AccuracyChart";
import { StreakHeatmap } from "@/components/StreakHeatmap";
import { CATEGORIES, CATEGORY_ORDER, SIGNS } from "@/data/signs";
import { MASTERY_STREAK } from "@/store/localStorageStore";
import { useAnswerEvents, useSignStates, useStats } from "@/store/useProgress";

const MODE_CARDS = [
  { to: "/study", icon: "📚", title: "לימוד", sub: "עיון בכל התמרורים" },
  { to: "/practice", icon: "✏️", title: "תרגול", sub: "שאלות אמריקאיות" },
  { to: "/theory", icon: "📖", title: "שאלות תיאוריה", sub: "מהמאגר הרשמי" },
  { to: "/exam", icon: "📝", title: "מבחן סימולציה", sub: "30 שאלות · 40 דקות" },
  { to: "/weak", icon: "🎯", title: "נקודות תורפה", sub: "התמרורים שמתבלבלים" },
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

  const masteredByCat = (cat: string) => {
    const states = signStates.data ?? {};
    const inCat = SIGNS.filter((s) => s.category === cat);
    const mastered = inCat.filter((s) => {
      const st = states[s.id];
      return st && (st.known || st.correctStreak >= MASTERY_STREAK);
    }).length;
    return { mastered, total: inCat.length };
  };

  return (
    <div className="flex flex-col gap-6">
      <header>
        <p className="text-text-muted text-[15px]">{greeting()} 👋</p>
        {stats.isLoading ? (
          <Skeleton className="h-12 w-40 mt-1" />
        ) : (
          <StatBig
            value={`${Math.round((stats.data?.accuracy ?? 0) * 100)}%`}
            label="דיוק כללי"
            className="mt-1"
          />
        )}
      </header>

      <Link to="/practice">
        <Button size="lg" className="w-full">
          המשך תרגול
        </Button>
      </Link>

      <div className="grid grid-cols-2 gap-3">
        {MODE_CARDS.map((card) => (
          <Link key={card.to} to={card.to}>
            <Card interactive className="p-4 h-full">
              <span className="text-[22px]">{card.icon}</span>
              <h2 className="font-heading font-semibold text-[18px] mt-1">
                {card.title}
              </h2>
              <p className="text-text-muted text-[13px]">{card.sub}</p>
            </Card>
          </Link>
        ))}
      </div>

      <Card className="p-4 grid grid-cols-3 divide-x divide-x-reverse divide-border text-center">
        <div className="px-2">
          <div className="tabular font-heading text-[24px] font-bold">
            🔥 {stats.data?.streakDays ?? 0}
          </div>
          <div className="text-text-muted text-[12px]">רצף ימים</div>
        </div>
        <div className="px-2">
          <div className="tabular font-heading text-[24px] font-bold">
            {stats.data?.masteredCount ?? 0}/{stats.data?.totalSigns ?? SIGNS.length}
          </div>
          <div className="text-text-muted text-[12px]">נשלטו</div>
        </div>
        <div className="px-2">
          <div className="tabular font-heading text-[24px] font-bold">
            {stats.data?.answeredToday ?? 0}
          </div>
          <div className="text-text-muted text-[12px]">שאלות היום</div>
        </div>
      </Card>

      <section>
        <h2 className="font-heading font-semibold text-[18px] mb-3">התקדמות</h2>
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
        <h2 className="font-heading font-semibold text-[18px] mb-3">קטגוריות</h2>
        <div className="grid grid-cols-2 gap-3">
          {CATEGORY_ORDER.map((cat) => {
            const { mastered, total } = masteredByCat(cat);
            const ratio = total ? mastered / total : 0;
            return (
              <Link key={cat} to={`/study?cat=${cat}`}>
                <Card interactive className="p-3 flex items-center gap-3">
                  <ProgressRing
                    value={ratio}
                    label={`${Math.round(ratio * 100)}`}
                  />
                  <div className="min-w-0">
                    <p className="font-semibold text-[14px] truncate">
                      {CATEGORIES[cat]}
                    </p>
                    <p className="tabular text-text-muted text-[12px]">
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
