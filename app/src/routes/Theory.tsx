import { useMemo, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { Button } from "@/components/Button";
import { Card } from "@/components/Card";
import { Pill } from "@/components/Pill";
import { QuestionView } from "@/components/QuestionView";
import { QUESTIONS, TOPICS, getQuestion } from "@/data/questions";
import type { TheoryQuestion } from "@/data/types";
import { selectSession } from "@/engine/scheduler";
import { useQuestionStates, useRecordQuestionAnswer } from "@/store/useProgress";

const SESSION_SIZE = 10;

export function Theory() {
  const location = useLocation();
  // Exam "תרגל את הטעויות" can seed the deck with specific missed question ids.
  const seedIds = (location.state as { seedIds?: string[] } | null)?.seedIds;

  const [topic, setTopic] = useState<string | null>(null); // null = all topics
  const [seed, setSeed] = useState(0);
  const [index, setIndex] = useState(0);
  const [selected, setSelected] = useState<number | null>(null);
  const [answered, setAnswered] = useState(false);
  const [correctCount, setCorrectCount] = useState(0);

  const recordQuestion = useRecordQuestionAnswer();
  const { data: questionStates } = useQuestionStates();

  // Adaptive session weighted toward weak/unseen questions (SPEC §4.1). Stable
  // across renders (keyed on seed/topic); states read once at session start.
  const session = useMemo<TheoryQuestion[]>(() => {
    if (seedIds && seedIds.length > 0) {
      return seedIds
        .map((id) => getQuestion(id))
        .filter((q): q is TheoryQuestion => Boolean(q));
    }
    const pool = topic
      ? QUESTIONS.filter((q) => q.category === topic)
      : QUESTIONS;
    return selectSession(pool, questionStates ?? {}, SESSION_SIZE);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [seed, topic]);

  const current = session[index];
  const finished = session.length > 0 && index >= session.length;

  function answer(optionIndex: number) {
    if (answered || !current) return;
    const isCorrect = optionIndex === current.correctIndex;
    setSelected(optionIndex);
    setAnswered(true);
    if (isCorrect) setCorrectCount((c) => c + 1);
    recordQuestion.mutate({
      questionId: current.id,
      isCorrect,
      mode: "theory",
    });
  }

  function next() {
    setSelected(null);
    setAnswered(false);
    setIndex((i) => i + 1);
  }

  function restart(t: string | null = topic) {
    setTopic(t);
    setSeed((s) => s + 1);
    setIndex(0);
    setSelected(null);
    setAnswered(false);
    setCorrectCount(0);
  }

  if (finished) {
    const pct = Math.round((correctCount / session.length) * 100);
    return (
      <div className="flex flex-col gap-5 items-center text-center pt-8">
        <h1 className="font-heading text-[22px] font-bold">סיימת את הסבב!</h1>
        <div className="tabular font-heading text-[56px] font-bold text-brand">
          {correctCount}/{session.length}
        </div>
        <p className="text-text-muted">דיוק בסבב זה: {pct}%</p>
        <div className="flex gap-3 w-full max-w-xs">
          <Button className="flex-1" onClick={() => restart(null)}>
            סבב חדש
          </Button>
          <Link to="/" className="flex-1">
            <Button variant="secondary" className="w-full">
              בית
            </Button>
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-5">
      <h1 className="font-heading text-[20px] font-bold">תרגול שאלות תיאוריה</h1>

      {/* Topic filter (hidden when practicing seeded exam mistakes). */}
      {!seedIds && (
        <div className="flex flex-wrap gap-2">
          <Pill active={topic === null} onClick={() => topic !== null && restart(null)}>
            הכל
          </Pill>
          {TOPICS.map((t) => (
            <Pill key={t} active={topic === t} onClick={() => topic !== t && restart(t)}>
              {t}
            </Pill>
          ))}
        </div>
      )}

      <div className="flex items-center justify-between">
        <span className="tabular text-text-muted text-[14px]">
          {index + 1}/{session.length}
        </span>
      </div>

      <div
        className="h-2 rounded-pill bg-surface-2 overflow-hidden"
        role="progressbar"
        aria-valuenow={index + (answered ? 1 : 0)}
        aria-valuemax={session.length}
      >
        <div
          className="h-full bg-brand transition-[width] duration-300 ease-out"
          style={{
            width: `${((index + (answered ? 1 : 0)) / session.length) * 100}%`,
          }}
        />
      </div>

      {current && (
        <>
          <QuestionView
            question={current}
            selected={selected}
            reveal={answered}
            disabled={answered}
            onSelect={answer}
          />

          {answered && (
            <Card className="p-4 bg-surface-2 flex flex-col gap-2">
              <p className="font-semibold text-[15px]">
                {selected === current.correctIndex ? "נכון! ✓" : "לא נכון ✗"}
              </p>
              <p className="text-text-muted text-[14px] leading-relaxed">
                <span className="font-semibold text-text">התשובה הנכונה: </span>
                {current.options[current.correctIndex]}
              </p>
              <Button onClick={next} className="mt-1">
                {index + 1 === session.length ? "סיום" : "השאלה הבאה"}
              </Button>
            </Card>
          )}
        </>
      )}
    </div>
  );
}
