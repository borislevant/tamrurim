import { useEffect, useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link, Navigate, useParams } from "react-router-dom";
import { Button } from "@/components/Button";
import { Card } from "@/components/Card";
import { ManualVisualRenderer } from "@/components/ManualVisualRenderer";
import { OptionButton, type OptionState } from "@/components/OptionButton";
import { Sheet } from "@/components/Sheet";
import { SignImage } from "@/components/SignImage";
import { asset } from "@/lib/asset";
import {
  getManualLessonMeta,
  getManualLessonNeighbors,
  loadManualLesson,
} from "@/data/manual";
import type {
  ManualCitation,
  ManualLessonMeta,
  ManualOfficialQuestion,
  ManualRelatedSign,
  ManualSourceRef,
} from "@/data/manual";
import { getSign } from "@/data/signs";
import type { TheoryQuestion } from "@/data/types";
import {
  useManualLessonProgress,
  useMarkManualLessonViewed,
  useRecordQuestionAnswer,
  useSetManualLessonCompleted,
} from "@/store/useProgress";

export function ManualLessonPage() {
  const { lessonId } = useParams();
  const meta = lessonId ? getManualLessonMeta(lessonId) : undefined;
  const neighbors = lessonId ? getManualLessonNeighbors(lessonId) : null;
  const [selectedSourceId, setSelectedSourceId] = useState<string | null>(null);
  const lessonQuery = useQuery({
    queryKey: ["manualLesson", lessonId],
    queryFn: () => loadManualLesson(lessonId as string),
    enabled: Boolean(lessonId && meta),
  });
  const manualProgress = useManualLessonProgress();
  const markViewed = useMarkManualLessonViewed();
  const setCompleted = useSetManualLessonCompleted();
  const loadedLessonId = lessonQuery.data?.lesson_id;

  const sourceById = useMemo(() => {
    if (!lessonQuery.data) return new Map<string, ManualSourceRef>();
    return new Map(lessonQuery.data.source_refs.map((source) => [source.source_id, source]));
  }, [lessonQuery.data]);

  useEffect(() => {
    if (loadedLessonId) markViewed.mutate(loadedLessonId);
  }, [loadedLessonId]);

  if (!lessonId || !meta || !neighbors) return <Navigate to="/manual" replace />;
  if (lessonQuery.isPending) {
    return <ManualLessonLoading meta={meta} neighbors={neighbors} />;
  }
  if (lessonQuery.isError || !lessonQuery.data) {
    return <ManualLessonError meta={meta} />;
  }

  const lesson = lessonQuery.data;
  const selectedSource = selectedSourceId ? sourceById.get(selectedSourceId) : undefined;
  const lessonProgress = manualProgress.data?.[lesson.lesson_id];
  const isCompleted = Boolean(lessonProgress?.completedAt);
  const completedCount = Object.values(manualProgress.data ?? {}).filter((state) =>
    Boolean(state.completedAt),
  ).length;

  return (
    <div className="flex flex-col gap-5">
      <header className="flex flex-col gap-3">
        <Link to="/manual" className="text-[14px] font-semibold text-brand">
          חזרה למדריך
        </Link>
        <div>
          <p className="mb-1 text-[13px] font-semibold text-text-muted">{lesson.subject}</p>
          <h1 className="font-heading text-[24px] font-bold leading-tight">{lesson.title}</h1>
        </div>
        <Card className="grid grid-cols-3 divide-x divide-x-reverse divide-border p-3 text-center">
          <Metric value={lesson.official_questions.length} label="שאלות" />
          <Metric value={lesson.source_refs.length} label="מקורות" />
          <Metric value={lesson.claims.length} label="טענות" />
        </Card>
      </header>

      <LessonPager
        previous={neighbors.previous}
        next={neighbors.next}
        currentIndex={neighbors.currentIndex}
        total={neighbors.total}
      />

      <LessonProgressCard
        currentIndex={neighbors.currentIndex}
        total={neighbors.total}
        completedCount={completedCount}
        completed={isCompleted}
        pending={setCompleted.isPending}
        onToggle={() =>
          setCompleted.mutate({
            lessonId: lesson.lesson_id,
            completed: !isCompleted,
          })
        }
      />

      <Card className="p-4">
        <p className="text-[14px] font-semibold text-text-muted">מטרת השיעור</p>
        <p className="mt-1 text-[17px] font-semibold leading-relaxed">{lesson.goal}</p>
      </Card>

      <CitationList
        title="הסבר פשוט"
        items={lesson.plain_explanation}
        sourceById={sourceById}
        onSource={setSelectedSourceId}
      />

      <CitationList
        title="כללים לזכור"
        items={lesson.must_remember_rules}
        sourceById={sourceById}
        onSource={setSelectedSourceId}
      />

      <CitationList
        title="איך מחליטים"
        items={lesson.decision_steps}
        ordered
        sourceById={sourceById}
        onSource={setSelectedSourceId}
      />

      <CitationCard
        title="תרחיש לדוגמה"
        item={lesson.example_scenario}
        sourceById={sourceById}
        onSource={setSelectedSourceId}
      />

      <CitationCard
        title="מלכודת נפוצה"
        item={lesson.common_trap}
        sourceById={sourceById}
        onSource={setSelectedSourceId}
      />

      <RelatedSigns
        signs={lesson.related_signs}
        sourceById={sourceById}
        onSource={setSelectedSourceId}
      />

      <ManualVisualRenderer spec={lesson.visual_spec} />

      <QuestionDrill questions={lesson.official_questions} />

      <ClaimsAudit
        claims={lesson.claims}
        sourceById={sourceById}
        onSource={setSelectedSourceId}
      />

      <SourcesList sources={lesson.source_refs} onSource={setSelectedSourceId} />

      <LessonPager
        previous={neighbors.previous}
        next={neighbors.next}
        currentIndex={neighbors.currentIndex}
        total={neighbors.total}
      />

      <SourceSheet source={selectedSource} onClose={() => setSelectedSourceId(null)} />
    </div>
  );
}

function ManualLessonLoading({
  meta,
  neighbors,
}: {
  meta: ManualLessonMeta;
  neighbors: NonNullable<ReturnType<typeof getManualLessonNeighbors>>;
}) {
  return (
    <div className="flex flex-col gap-5">
      <Link to="/manual" className="text-[14px] font-semibold text-brand">
        חזרה למדריך
      </Link>
      <Card className="p-4">
        <p className="mb-1 text-[13px] font-semibold text-text-muted">{meta.subject}</p>
        <h1 className="font-heading text-[24px] font-bold leading-tight">{meta.title}</h1>
        <p className="mt-3 text-[14px] text-text-muted">טוען את תוכן השיעור...</p>
      </Card>
      <LessonPager
        previous={neighbors.previous}
        next={neighbors.next}
        currentIndex={neighbors.currentIndex}
        total={neighbors.total}
      />
    </div>
  );
}

function ManualLessonError({ meta }: { meta: ManualLessonMeta }) {
  return (
    <div className="flex flex-col gap-5">
      <Link to="/manual" className="text-[14px] font-semibold text-brand">
        חזרה למדריך
      </Link>
      <Card className="p-4">
        <p className="mb-1 text-[13px] font-semibold text-text-muted">{meta.subject}</p>
        <h1 className="font-heading text-[24px] font-bold leading-tight">{meta.title}</h1>
        <p className="mt-3 text-[14px] leading-relaxed text-text-muted">
          לא ניתן לטעון את השיעור כרגע.
        </p>
      </Card>
    </div>
  );
}

function LessonPager({
  previous,
  next,
  currentIndex,
  total,
}: {
  previous: ManualLessonMeta | null;
  next: ManualLessonMeta | null;
  currentIndex: number;
  total: number;
}) {
  const position = currentIndex + 1;
  return (
    <nav aria-label="ניווט שיעורים" className="grid grid-cols-2 gap-3">
      <LessonPagerItem lesson={previous} label="השיעור הקודם" align="start" />
      <LessonPagerItem lesson={next} label="השיעור הבא" align="end" />
      <div className="col-span-2 text-center tabular text-[12px] font-semibold text-text-muted">
        שיעור {position}/{total}
      </div>
    </nav>
  );
}

function LessonPagerItem({
  lesson,
  label,
  align,
}: {
  lesson: ManualLessonMeta | null;
  label: string;
  align: "start" | "end";
}) {
  const content = (
    <>
      <span className="text-[12px] font-semibold text-text-muted">{label}</span>
      <span className="mt-1 line-clamp-2 text-[14px] font-semibold leading-snug">
        {lesson?.title ?? "אין שיעור"}
      </span>
    </>
  );

  const alignmentClass = align === "start" ? "text-start" : "text-end";
  const className = `min-h-[74px] rounded-card border border-border p-3 ${alignmentClass} ${
    lesson ? "bg-surface shadow-soft" : "bg-surface-2 opacity-60"
  }`;

  if (!lesson) {
    return <div className={className}>{content}</div>;
  }

  return (
    <Link to={`/manual/${lesson.lesson_id}`} className={className}>
      {content}
    </Link>
  );
}

function LessonProgressCard({
  currentIndex,
  total,
  completedCount,
  completed,
  pending,
  onToggle,
}: {
  currentIndex: number;
  total: number;
  completedCount: number;
  completed: boolean;
  pending: boolean;
  onToggle: () => void;
}) {
  const lessonPercent = total ? Math.round(((currentIndex + 1) / total) * 100) : 0;
  const completedPercent = total ? Math.round((completedCount / total) * 100) : 0;

  return (
    <Card className="p-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-[13px] font-semibold text-text-muted">התקדמות בשיעורים</p>
          <p className="mt-1 text-[15px] leading-relaxed">
            {completedCount}/{total} שיעורים הושלמו · מיקום נוכחי {lessonPercent}%
          </p>
        </div>
        <Button
          type="button"
          variant={completed ? "secondary" : "primary"}
          disabled={pending}
          onClick={onToggle}
          className="w-full sm:w-auto"
        >
          {completed ? "בטל השלמה" : "סמן כהושלם"}
        </Button>
      </div>
      <div className="mt-3 h-2 overflow-hidden rounded-pill bg-surface-2">
        <div className="h-full bg-brand" style={{ width: `${completedPercent}%` }} />
      </div>
      {completed && (
        <p className="mt-2 text-[13px] font-semibold text-success">השיעור סומן כהושלם</p>
      )}
    </Card>
  );
}

function Metric({ value, label }: { value: number; label: string }) {
  return (
    <div className="px-2">
      <div className="tabular font-heading text-[22px] font-bold">{value}</div>
      <div className="text-[12px] text-text-muted">{label}</div>
    </div>
  );
}

function CitationList({
  title,
  items,
  ordered = false,
  sourceById,
  onSource,
}: {
  title: string;
  items: ManualCitation[];
  ordered?: boolean;
  sourceById: Map<string, ManualSourceRef>;
  onSource: (sourceId: string) => void;
}) {
  if (!items.length) return null;
  const ListTag = ordered ? "ol" : "ul";
  return (
    <section className="flex flex-col gap-3">
      <h2 className="font-heading text-[18px] font-semibold">{title}</h2>
      <Card className="p-4">
        <ListTag className={ordered ? "flex list-decimal flex-col gap-3 pr-5" : "flex list-disc flex-col gap-3 pr-5"}>
          {items.map((item, index) => (
            <li key={`${item.text}-${index}`} className="leading-relaxed">
              <CitationText item={item} sourceById={sourceById} onSource={onSource} />
            </li>
          ))}
        </ListTag>
      </Card>
    </section>
  );
}

function CitationCard({
  title,
  item,
  sourceById,
  onSource,
}: {
  title: string;
  item: ManualCitation;
  sourceById: Map<string, ManualSourceRef>;
  onSource: (sourceId: string) => void;
}) {
  return (
    <section className="flex flex-col gap-3">
      <h2 className="font-heading text-[18px] font-semibold">{title}</h2>
      <Card className="p-4 leading-relaxed">
        <CitationText item={item} sourceById={sourceById} onSource={onSource} />
      </Card>
    </section>
  );
}

function CitationText({
  item,
  sourceById,
  onSource,
}: {
  item: ManualCitation;
  sourceById: Map<string, ManualSourceRef>;
  onSource: (sourceId: string) => void;
}) {
  return (
    <>
      <span>{item.text}</span>
      <span className="mr-2 inline-flex flex-wrap gap-1 align-middle">
        {item.source_ids.map((sourceId) => (
          <SourceChip
            key={sourceId}
            sourceId={sourceId}
            source={sourceById.get(sourceId)}
            onClick={() => onSource(sourceId)}
          />
        ))}
      </span>
    </>
  );
}

function SourceChip({
  sourceId,
  source,
  onClick,
}: {
  sourceId: string;
  source: ManualSourceRef | undefined;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="tabular rounded-pill border border-border bg-surface-2 px-2 py-0.5 text-[11px] font-semibold text-brand"
      title={source?.title ?? sourceId}
    >
      {shortSourceId(sourceId)}
    </button>
  );
}

function RelatedSigns({
  signs,
  sourceById,
  onSource,
}: {
  signs: ManualRelatedSign[];
  sourceById: Map<string, ManualSourceRef>;
  onSource: (sourceId: string) => void;
}) {
  if (!signs.length) return null;
  return (
    <section className="flex flex-col gap-3">
      <h2 className="font-heading text-[18px] font-semibold">תמרורים קשורים</h2>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        {signs.map((related) => {
          const sign = getSign(related.sign_id);
          return (
            <Card key={related.sign_id} className="p-3">
              <div className="flex gap-3">
                {sign && <SignImage sign={sign} className="h-20 w-20 shrink-0 rounded-btn" />}
                <div className="min-w-0 flex-1">
                  <p className="tabular text-[13px] font-semibold text-brand">
                    {related.sign_id}
                  </p>
                  <p className="text-[14px] font-semibold leading-snug">{related.name}</p>
                  <div className="mt-2 flex flex-wrap gap-1">
                    {related.source_ids.map((sourceId) => (
                      <SourceChip
                        key={sourceId}
                        sourceId={sourceId}
                        source={sourceById.get(sourceId)}
                        onClick={() => onSource(sourceId)}
                      />
                    ))}
                  </div>
                </div>
              </div>
            </Card>
          );
        })}
      </div>
    </section>
  );
}

function QuestionDrill({ questions }: { questions: ManualOfficialQuestion[] }) {
  const [index, setIndex] = useState(0);
  const [selected, setSelected] = useState<number | null>(null);
  const [answered, setAnswered] = useState(false);
  const [correct, setCorrect] = useState(0);
  const recordQuestion = useRecordQuestionAnswer();

  if (!questions.length) return null;

  const current = questions[index];
  const question = toTheoryQuestion(current);

  function answer(optionIndex: number) {
    if (answered) return;
    const isCorrect = optionIndex === current.correct_answer_index;
    setSelected(optionIndex);
    setAnswered(true);
    if (isCorrect) setCorrect((value) => value + 1);
    recordQuestion.mutate({
      questionId: current.id,
      isCorrect,
      mode: "theory",
    });
  }

  function next() {
    const isLastQuestion = index + 1 === questions.length;
    setSelected(null);
    setAnswered(false);
    setIndex(isLastQuestion ? 0 : index + 1);
    if (isLastQuestion) setCorrect(0);
  }

  function optionState(optionIndex: number): OptionState {
    if (!answered) return "idle";
    if (optionIndex === current.correct_answer_index) return "correct";
    if (optionIndex === selected) return "incorrect";
    return "dimmed";
  }

  return (
    <section className="flex flex-col gap-3">
      <div className="flex items-end justify-between gap-3">
        <h2 className="font-heading text-[18px] font-semibold">שאלות רשמיות</h2>
        <span className="tabular text-[13px] text-text-muted">
          {index + 1}/{questions.length}
        </span>
      </div>
      <Card className="p-4">
        <div className="mb-4 h-2 overflow-hidden rounded-pill bg-surface-2">
          <div
            className="h-full bg-brand"
            style={{ width: `${((index + 1) / questions.length) * 100}%` }}
          />
        </div>

        {question.image && (
          <div className="mb-4 flex justify-center rounded-btn bg-white p-3">
            <img
              src={asset(question.image)}
              alt={question.question}
              loading="lazy"
              className="max-h-48 w-auto object-contain"
            />
          </div>
        )}

        <p className="mb-4 text-[17px] font-semibold leading-relaxed">
          {question.question}
        </p>

        <div role="radiogroup" aria-label="אפשרויות" className="flex flex-col gap-3">
          {question.options.map((option, optionIndex) => (
            <OptionButton
              key={optionIndex}
              state={optionState(optionIndex)}
              selected={selected === optionIndex}
              disabled={answered}
              onClick={() => answer(optionIndex)}
            >
              {option}
            </OptionButton>
          ))}
        </div>

        {answered && (
          <div className="mt-4 rounded-btn bg-surface-2 p-3">
            <p className="font-semibold">
              {selected === current.correct_answer_index ? "נכון" : "לא נכון"}
            </p>
            <p className="mt-1 text-[14px] leading-relaxed text-text-muted">
              התשובה הנכונה: {current.correct_answer}
            </p>
            <div className="mt-3 flex items-center justify-between gap-3">
              <span className="tabular text-[13px] text-text-muted">
                {correct}/{index + 1} נכון
              </span>
              <Button onClick={next}>
                {index + 1 === questions.length ? "התחל שוב" : "שאלה הבאה"}
              </Button>
            </div>
          </div>
        )}
      </Card>
    </section>
  );
}

function toTheoryQuestion(question: ManualOfficialQuestion): TheoryQuestion {
  return {
    id: question.id,
    question: question.question,
    options: question.answers,
    correctIndex: question.correct_answer_index,
    category: question.category,
    classes: ["B"],
    image: question.image,
    imageId: question.image_id,
  };
}

function ClaimsAudit({
  claims,
  sourceById,
  onSource,
}: {
  claims: ManualCitation[];
  sourceById: Map<string, ManualSourceRef>;
  onSource: (sourceId: string) => void;
}) {
  if (!claims.length) return null;
  return (
    <details className="rounded-card border border-border bg-surface p-4 shadow-soft">
      <summary className="cursor-pointer font-heading text-[17px] font-semibold">
        טענות ומקורות
      </summary>
      <ul className="mt-4 flex list-disc flex-col gap-3 pr-5">
        {claims.map((claim, index) => (
          <li key={`${claim.text}-${index}`} className="text-[14px] leading-relaxed">
            <CitationText item={claim} sourceById={sourceById} onSource={onSource} />
          </li>
        ))}
      </ul>
    </details>
  );
}

function SourcesList({
  sources,
  onSource,
}: {
  sources: ManualSourceRef[];
  onSource: (sourceId: string) => void;
}) {
  if (!sources.length) return null;
  return (
    <section className="flex flex-col gap-3">
      <h2 className="font-heading text-[18px] font-semibold">מקורות</h2>
      <Card className="p-4">
        <div className="flex flex-wrap gap-2">
          {sources.map((source) => (
            <button
              key={source.source_id}
              type="button"
              onClick={() => onSource(source.source_id)}
              className="rounded-pill border border-border bg-surface-2 px-3 py-1 text-[12px] font-semibold text-text-muted"
            >
              {shortSourceId(source.source_id)}
            </button>
          ))}
        </div>
      </Card>
    </section>
  );
}

function SourceSheet({
  source,
  onClose,
}: {
  source: ManualSourceRef | undefined;
  onClose: () => void;
}) {
  return (
    <Sheet open={Boolean(source)} onClose={onClose} title={source?.title}>
      {source && (
        <div className="flex flex-col gap-3">
          <div className="flex flex-wrap gap-2">
            <span className="tabular rounded-pill bg-brand-tint px-3 py-1 text-[12px] font-semibold text-brand">
              {source.source_id}
            </span>
            {source.section && (
              <span className="rounded-pill bg-surface-2 px-3 py-1 text-[12px] font-semibold text-text-muted">
                {source.section}
              </span>
            )}
          </div>
          {source.section_title && (
            <p className="text-[14px] font-semibold">{source.section_title}</p>
          )}
          <p className="text-[15px] leading-relaxed text-text">{source.text_excerpt}</p>
          {source.url && (
            <a
              href={source.url}
              target="_blank"
              rel="noreferrer"
              className="font-semibold text-brand"
            >
              פתיחת מקור
            </a>
          )}
        </div>
      )}
    </Sheet>
  );
}

function shortSourceId(sourceId: string): string {
  return sourceId
    .replace("official-question-", "q")
    .replace("traffic-regs-", "תקנה ")
    .replace("sign-board-", "תמרור ");
}
