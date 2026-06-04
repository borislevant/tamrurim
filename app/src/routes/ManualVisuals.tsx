import { useMemo, useState } from "react";
import type { ReactNode } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { Card } from "@/components/Card";
import { ManualVisualRenderer } from "@/components/ManualVisualRenderer";
import {
  MANUAL_INDEX,
  loadManualLesson,
} from "@/data/manual";
import type {
  ManualLesson,
  ManualLessonMeta,
  ManualVisualFamily,
} from "@/data/manual";
import { cn } from "@/lib/cn";

type VisualStatus = "supported" | "generic";
type StatusFilter = "all" | VisualStatus;
type FamilyFilter = "all" | ManualVisualFamily;

interface VisualQaItem {
  meta: ManualLessonMeta;
  lesson: ManualLesson | undefined;
  family: ManualVisualFamily;
  rawType: string;
  status: VisualStatus;
}

export function ManualVisuals() {
  const [status, setStatus] = useState<StatusFilter>("all");
  const [family, setFamily] = useState<FamilyFilter>("all");

  const lessonsQuery = useQuery({
    queryKey: ["manualVisuals"],
    queryFn: async () => {
      const lessons = await Promise.all(
        MANUAL_INDEX.lessons.map((lesson) => loadManualLesson(lesson.lesson_id)),
      );
      return lessons.filter((lesson): lesson is ManualLesson => Boolean(lesson));
    },
  });

  const lessonById = useMemo(() => {
    return new Map((lessonsQuery.data ?? []).map((lesson) => [lesson.lesson_id, lesson]));
  }, [lessonsQuery.data]);

  const items = useMemo<VisualQaItem[]>(() => {
    return MANUAL_INDEX.lessons.map((meta) => {
      const lesson = lessonById.get(meta.lesson_id);
      const family = lesson?.visual_family ?? meta.visual_family;
      return {
        meta,
        lesson,
        family,
        rawType: String(lesson?.visual_spec?.type ?? meta.visual_type ?? "unknown"),
        status: family === "generic_sequence" ? "generic" : "supported",
      };
    });
  }, [lessonById]);

  const familyOptions = useMemo(() => {
    return Array.from(new Set(items.map((item) => item.family))).sort();
  }, [items]);

  const familyCounts = useMemo(() => {
    return items.reduce(
      (counts, item) => {
        counts[item.family] = (counts[item.family] ?? 0) + 1;
        return counts;
      },
      {} as Partial<Record<ManualVisualFamily, number>>,
    );
  }, [items]);

  const unsupportedCount = items.filter((item) => item.status === "generic").length;
  const supportedCount = items.length - unsupportedCount;

  const filteredItems = items.filter((item) => {
    if (status !== "all" && item.status !== status) return false;
    if (family !== "all" && item.family !== family) return false;
    return true;
  });

  return (
    <div className="flex flex-col gap-5">
      <header className="flex flex-col gap-3">
        <Link to="/manual" className="text-[14px] font-semibold text-brand">
          חזרה למדריך
        </Link>
        <div>
          <p className="text-[13px] font-semibold text-text-muted">Visual QA</p>
          <h1 className="font-heading text-[24px] font-bold leading-tight">
            בדיקת המחשות
          </h1>
          <p className="mt-2 text-[14px] leading-relaxed text-text-muted">
            כל שיעורי המדריך עם משפחת renderer, מצב תמיכה ותצוגה מקדימה.
          </p>
        </div>
      </header>

      <section className="grid grid-cols-3 gap-3">
        <MetricCard label="שיעורים" value={items.length} />
        <MetricCard label="נתמכים" value={supportedCount} tone="success" />
        <MetricCard label="generic" value={unsupportedCount} tone="danger" />
      </section>

      <Card className="p-4">
        <div className="flex flex-col gap-3">
          <div className="flex flex-wrap gap-2">
            <FilterButton active={status === "all"} onClick={() => setStatus("all")}>
              הכל
            </FilterButton>
            <FilterButton active={status === "supported"} onClick={() => setStatus("supported")}>
              נתמכים
            </FilterButton>
            <FilterButton active={status === "generic"} tone="danger" onClick={() => setStatus("generic")}>
              unsupported/generic
            </FilterButton>
          </div>

          <div className="flex gap-2 overflow-x-auto pb-1">
            <FilterButton active={family === "all"} onClick={() => setFamily("all")}>
              כל המשפחות
            </FilterButton>
            {familyOptions.map((option) => (
              <FilterButton
                key={option}
                active={family === option}
                onClick={() => setFamily(option)}
              >
                {option} ({familyCounts[option] ?? 0})
              </FilterButton>
            ))}
          </div>
        </div>
      </Card>

      {lessonsQuery.isPending && (
        <Card className="p-4 text-[14px] text-text-muted">טוען שיעורי QA...</Card>
      )}

      {lessonsQuery.isError && (
        <Card className="p-4 text-[14px] text-danger">
          לא ניתן לטעון את שיעורי המדריך.
        </Card>
      )}

      <section className="grid gap-3 sm:grid-cols-2">
        {filteredItems.map((item) => (
          <VisualQaCard key={item.meta.lesson_id} item={item} />
        ))}
      </section>
    </div>
  );
}

function MetricCard({
  label,
  value,
  tone = "neutral",
}: {
  label: string;
  value: number;
  tone?: "neutral" | "success" | "danger";
}) {
  return (
    <Card className="p-3 text-center">
      <p
        className={cn(
          "font-heading text-[22px] font-bold",
          tone === "success" && "text-success",
          tone === "danger" && "text-danger",
        )}
      >
        {value}
      </p>
      <p className="mt-1 text-[12px] font-semibold text-text-muted">{label}</p>
    </Card>
  );
}

function FilterButton({
  active,
  tone = "neutral",
  onClick,
  children,
}: {
  active: boolean;
  tone?: "neutral" | "danger";
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "min-h-[38px] shrink-0 rounded-pill border px-3 py-1.5 text-[13px] font-semibold transition-colors",
        active && tone === "neutral" && "border-brand bg-brand-tint text-brand",
        active && tone === "danger" && "border-danger bg-danger-tint text-danger",
        !active && "border-border bg-surface text-text-muted hover:bg-surface-2",
      )}
    >
      {children}
    </button>
  );
}

function VisualQaCard({ item }: { item: VisualQaItem }) {
  return (
    <Card className="overflow-hidden">
      <div className="flex min-h-[122px] flex-col gap-2 p-3">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <Link
              to={`/manual/${item.meta.lesson_id}`}
              className="line-clamp-2 font-heading text-[15px] font-semibold leading-snug hover:text-brand"
            >
              {item.meta.title}
            </Link>
            <p className="mt-1 truncate text-[12px] text-text-muted">{item.meta.subject}</p>
          </div>
          <StatusPill status={item.status} />
        </div>
        <div className="flex flex-wrap gap-1.5 text-[11px] font-semibold">
          <span className="rounded-pill bg-brand-tint px-2 py-1 text-brand">
            {item.family}
          </span>
          <span className="rounded-pill bg-surface-2 px-2 py-1 text-text-muted">
            {item.rawType}
          </span>
        </div>
        <p className="truncate text-[11px] text-text-muted">{item.meta.lesson_id}</p>
      </div>

      <div className="border-t border-border bg-surface-2 p-2">
        <div className="h-[230px] overflow-hidden rounded-btn border border-border bg-bg">
          {item.lesson ? (
            <div className="pointer-events-none origin-top-right scale-[0.58] select-none [width:172%]">
              <ManualVisualRenderer spec={item.lesson.visual_spec} />
            </div>
          ) : (
            <div className="flex h-full items-center justify-center text-[13px] text-text-muted">
              אין JSON לשיעור
            </div>
          )}
        </div>
      </div>
    </Card>
  );
}

function StatusPill({ status }: { status: VisualStatus }) {
  if (status === "generic") {
    return (
      <span className="shrink-0 rounded-pill bg-danger-tint px-2.5 py-1 text-[11px] font-bold text-danger">
        unsupported/generic
      </span>
    );
  }
  return (
    <span className="shrink-0 rounded-pill bg-success-tint px-2.5 py-1 text-[11px] font-bold text-success">
      supported
    </span>
  );
}
