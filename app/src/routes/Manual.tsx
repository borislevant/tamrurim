import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { Card } from "@/components/Card";
import { Pill } from "@/components/Pill";
import { MANUAL_INDEX, MANUAL_SUBJECTS } from "@/data/manual";
import type { ManualLessonMeta } from "@/data/manual";
import { useManualLessonProgress } from "@/store/useProgress";

type SubjectFilter = string | "all";

export function Manual() {
  const [subject, setSubject] = useState<SubjectFilter>("all");
  const [query, setQuery] = useState("");
  const progress = useManualLessonProgress();

  const completedLessonIds = useMemo(() => {
    const states = progress.data ?? {};
    return new Set(
      Object.values(states)
        .filter((state) => Boolean(state.completedAt))
        .map((state) => state.lessonId),
    );
  }, [progress.data]);

  const viewedLessonIds = useMemo(() => {
    const states = progress.data ?? {};
    return new Set(
      Object.values(states)
        .filter((state) => Boolean(state.lastViewedAt))
        .map((state) => state.lessonId),
    );
  }, [progress.data]);

  const completedCount = completedLessonIds.size;
  const completionPercent = MANUAL_INDEX.lesson_count
    ? Math.round((completedCount / MANUAL_INDEX.lesson_count) * 100)
    : 0;

  const lessons = useMemo(() => {
    const normalizedQuery = query.trim();
    return MANUAL_INDEX.lessons.filter((lesson) => {
      if (subject !== "all" && lesson.subject !== subject) return false;
      if (!normalizedQuery) return true;
      return (
        lesson.title.includes(normalizedQuery) ||
        lesson.subject.includes(normalizedQuery) ||
        lesson.lesson_id.includes(normalizedQuery)
      );
    });
  }, [query, subject]);

  return (
    <div className="flex flex-col gap-5">
      <header className="flex flex-col gap-3">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h1 className="font-heading text-[22px] font-bold">המדריך</h1>
            <p className="mt-1 text-[14px] leading-relaxed text-text-muted">
              {MANUAL_INDEX.lesson_count} שיעורים לפי חמשת נושאי הלימוד, עם מקורות ושאלות רשמיות.
            </p>
          </div>
          <Link
            to="/manual/visuals"
            className="shrink-0 rounded-pill border border-border bg-surface px-3 py-2 text-[13px] font-semibold text-text-muted hover:bg-surface-2"
          >
            Visual QA
          </Link>
        </div>
      </header>

      <Card className="p-4">
        <div className="flex items-center justify-between gap-3">
          <div>
            <p className="text-[13px] font-semibold text-text-muted">התקדמות במדריך</p>
            <p className="mt-1 font-heading text-[22px] font-bold">
              {completedCount}/{MANUAL_INDEX.lesson_count}
            </p>
          </div>
          <span className="tabular rounded-pill bg-brand-tint px-3 py-1 text-[13px] font-semibold text-brand">
            {completionPercent}%
          </span>
        </div>
        <div className="mt-3 h-2 overflow-hidden rounded-pill bg-surface-2">
          <div className="h-full bg-brand" style={{ width: `${completionPercent}%` }} />
        </div>
      </Card>

      <input
        type="search"
        value={query}
        onChange={(event) => setQuery(event.target.value)}
        placeholder="חיפוש שיעור…"
        className="h-11 rounded-btn border border-border bg-surface px-4 text-[16px] text-text placeholder:text-text-muted"
      />

      <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1">
        <Pill active={subject === "all"} onClick={() => setSubject("all")}>
          הכל
        </Pill>
        {MANUAL_SUBJECTS.map((item) => (
          <Pill
            key={item.subject}
            active={subject === item.subject}
            onClick={() => setSubject(item.subject)}
          >
            {item.subject}
          </Pill>
        ))}
      </div>

      {subject === "all" && !query.trim() ? (
        <div className="flex flex-col gap-5">
          {MANUAL_SUBJECTS.map((item) => (
            <section key={item.subject} className="flex flex-col gap-3">
              <div className="flex items-end justify-between gap-3">
                <h2 className="font-heading text-[18px] font-semibold">{item.subject}</h2>
                <span className="tabular text-[13px] text-text-muted">
                  {item.lesson_count} שיעורים
                </span>
              </div>
              <div className="grid gap-3">
                {item.lessons.map((lesson) => (
                  <LessonCard
                    key={lesson.lesson_id}
                    lesson={lesson}
                    completed={completedLessonIds.has(lesson.lesson_id)}
                    viewed={viewedLessonIds.has(lesson.lesson_id)}
                  />
                ))}
              </div>
            </section>
          ))}
        </div>
      ) : lessons.length ? (
        <div className="grid gap-3">
          {lessons.map((lesson) => (
            <LessonCard
              key={lesson.lesson_id}
              lesson={lesson}
              completed={completedLessonIds.has(lesson.lesson_id)}
              viewed={viewedLessonIds.has(lesson.lesson_id)}
            />
          ))}
        </div>
      ) : (
        <div className="py-16 text-center text-text-muted">
          <p className="text-[16px]">לא נמצאו שיעורים</p>
          <p className="mt-1 text-[13px]">נסה לחפש מילה אחרת או לנקות את הסינון.</p>
        </div>
      )}
    </div>
  );
}

function LessonCard({
  lesson,
  completed,
  viewed,
}: {
  lesson: ManualLessonMeta;
  completed: boolean;
  viewed: boolean;
}) {
  return (
    <Link to={`/manual/${lesson.lesson_id}`}>
      <Card interactive className="p-4">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h3 className="font-heading text-[17px] font-semibold leading-snug">
              {lesson.title}
            </h3>
            <p className="mt-1 text-[13px] text-text-muted">{lesson.subject}</p>
          </div>
          <span className="shrink-0 rounded-pill bg-brand-tint px-2.5 py-1 text-[12px] font-semibold text-brand">
            {lesson.official_question_count}
          </span>
        </div>
        <div className="mt-3 flex flex-wrap gap-2 text-[12px] text-text-muted">
          {completed && (
            <span className="rounded-pill bg-success-tint px-2.5 py-1 font-semibold text-success">
              הושלם
            </span>
          )}
          {!completed && viewed && (
            <span className="rounded-pill bg-surface-2 px-2.5 py-1 font-semibold">
              נצפה
            </span>
          )}
          <span>{lesson.source_count} מקורות</span>
          <span>המחשה: {lesson.visual_family ?? lesson.visual_type}</span>
        </div>
      </Card>
    </Link>
  );
}
