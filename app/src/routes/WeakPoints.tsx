import { useMemo, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { Button } from "@/components/Button";
import { Card } from "@/components/Card";
import { OptionButton, type OptionState } from "@/components/OptionButton";
import { SignImage } from "@/components/SignImage";
import { Skeleton } from "@/components/Skeleton";
import { SIGNS, getSign } from "@/data/signs";
import type { Sign } from "@/data/types";
import { buildQuestion } from "@/engine/practice";
import { weakPoints } from "@/engine/scheduler";
import { useRecordAnswer, useSignStates } from "@/store/useProgress";

const DECK_SIZE = 12;

export function WeakPoints() {
  const location = useLocation();
  // Exam "תרגל את הטעויות" can seed the deck with specific missed sign ids.
  const seedIds = (location.state as { seedIds?: string[] } | null)?.seedIds;

  const { data: signStates, isLoading } = useSignStates();
  const recordAnswer = useRecordAnswer();

  const [index, setIndex] = useState(0);
  const [answeredId, setAnsweredId] = useState<string | null>(null);

  // Deck is computed once from the (initial) states / seed. Stable across answers.
  const deck = useMemo<Sign[]>(() => {
    if (seedIds && seedIds.length > 0) {
      return seedIds
        .map((id) => getSign(id))
        .filter((s): s is Sign => Boolean(s));
    }
    return weakPoints(SIGNS, signStates ?? {}, DECK_SIZE).map((w) => w.item);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isLoading]);

  const current = deck[index];
  const finished = deck.length > 0 && index >= deck.length;

  const question = useMemo(
    () => (current ? buildQuestion(current, SIGNS, { difficulty: "hard" }) : undefined),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [current?.id],
  );

  function answer(option: Sign) {
    if (answeredId || !current) return;
    setAnsweredId(option.id);
    recordAnswer.mutate({
      signId: current.id,
      isCorrect: option.id === current.id,
      mode: "practice",
    });
  }

  function next() {
    setAnsweredId(null);
    setIndex((i) => i + 1);
  }

  function optionState(option: Sign): OptionState {
    if (!answeredId) return "idle";
    if (option.id === current?.id) return "correct";
    if (option.id === answeredId) return "incorrect";
    return "dimmed";
  }

  if (isLoading) {
    return (
      <div className="flex flex-col gap-4">
        <Skeleton className="h-8 w-40" />
        <Skeleton className="h-44 w-full" />
      </div>
    );
  }

  // Empty state — nothing weak yet.
  if (deck.length === 0) {
    return (
      <div className="flex flex-col items-center text-center gap-4 pt-10">
        <span className="text-[48px]">💪</span>
        <h1 className="font-heading text-[22px] font-bold">נקודות תורפה</h1>
        <p className="text-text-muted max-w-xs">
          אין עדיין נקודות תורפה — תרגל קצת!
        </p>
        <Link to="/practice">
          <Button>לתרגול</Button>
        </Link>
      </div>
    );
  }

  if (finished) {
    return (
      <div className="flex flex-col items-center text-center gap-4 pt-10">
        <span className="text-[48px]">🎯</span>
        <h1 className="font-heading text-[22px] font-bold">כל הכבוד!</h1>
        <p className="text-text-muted">סיימת לתרגל את נקודות התורפה.</p>
        <div className="flex gap-3">
          <Link to="/practice">
            <Button>המשך תרגול</Button>
          </Link>
          <Link to="/">
            <Button variant="secondary">בית</Button>
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-5">
      <div className="flex items-center justify-between">
        <h1 className="font-heading text-[20px] font-bold">נקודות תורפה</h1>
        <span className="tabular text-text-muted text-[14px]">
          {index + 1}/{deck.length}
        </span>
      </div>

      {current && question && (
        <>
          <Card className="p-4">
            <SignImage sign={current} className="h-44" />
          </Card>

          <p className="text-text-muted text-[15px] text-center">
            מהו פירוש התמרור?
          </p>

          <div role="radiogroup" aria-label="אפשרויות" className="flex flex-col gap-3">
            {question.options.map((option) => (
              <OptionButton
                key={option.id}
                state={optionState(option)}
                selected={option.id === answeredId}
                disabled={answeredId !== null}
                onClick={() => answer(option)}
              >
                {option.name}
              </OptionButton>
            ))}
          </div>

          {answeredId && (
            <Card className="p-4 bg-surface-2 flex flex-col gap-2">
              <p className="font-semibold text-[15px]">
                {answeredId === current.id ? "נכון! ✓" : "לא נכון ✗"}
              </p>
              <p className="text-text-muted text-[14px] leading-relaxed">
                <span className="font-semibold text-text">{current.name}</span>
                {" — "}
                {current.meaning}
              </p>
              <Button onClick={next} className="mt-1">
                {index + 1 === deck.length ? "סיום" : "הבא"}
              </Button>
            </Card>
          )}
        </>
      )}
    </div>
  );
}
