import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { Pill } from "@/components/Pill";
import { Button } from "@/components/Button";
import { Card } from "@/components/Card";
import { OptionButton, type OptionState } from "@/components/OptionButton";
import { SignImage } from "@/components/SignImage";
import { SIGNS } from "@/data/signs";
import type { Sign } from "@/data/types";
import { buildQuestion, type Difficulty } from "@/engine/practice";
import { selectSession } from "@/engine/scheduler";
import { useRecordAnswer, useSignStates } from "@/store/useProgress";

const SESSION_SIZE = 10;

export function Practice() {
  const [difficulty, setDifficulty] = useState<Difficulty>("normal");
  const [seed, setSeed] = useState(0); // bump to start a fresh session
  const [index, setIndex] = useState(0);
  const [answeredId, setAnsweredId] = useState<string | null>(null);
  const [correctCount, setCorrectCount] = useState(0);

  const recordAnswer = useRecordAnswer();
  const { data: signStates } = useSignStates();

  // Adaptive session: weighted toward weak/unseen signs (SPEC §4.1). Stable
  // across renders (keyed on seed); states are read once at session start.
  const session = useMemo(
    () => selectSession(SIGNS, signStates ?? {}, SESSION_SIZE),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [seed],
  );
  const current: Sign | undefined = session[index];
  const question = useMemo(
    () =>
      current ? buildQuestion(current, SIGNS, { difficulty }) : undefined,
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [seed, index, difficulty, current?.id],
  );

  const finished = index >= session.length;

  function answer(option: Sign) {
    if (answeredId || !current) return;
    const isCorrect = option.id === current.id;
    setAnsweredId(option.id);
    if (isCorrect) setCorrectCount((c) => c + 1);
    recordAnswer.mutate({
      signId: current.id,
      isCorrect,
      mode: "practice",
    });
  }

  function next() {
    setAnsweredId(null);
    setIndex((i) => i + 1);
  }

  function restart(d: Difficulty = difficulty) {
    setDifficulty(d);
    setSeed((s) => s + 1);
    setIndex(0);
    setAnsweredId(null);
    setCorrectCount(0);
  }

  function optionState(option: Sign): OptionState {
    if (!answeredId) return "idle";
    if (option.id === current?.id) return "correct";
    if (option.id === answeredId) return "incorrect";
    return "dimmed";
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
          <Button className="flex-1" onClick={() => restart()}>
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

  const progress = ((index + (answeredId ? 1 : 0)) / session.length) * 100;

  return (
    <div className="flex flex-col gap-5">
      <div className="flex items-center justify-between">
        <div className="flex gap-2">
          <Pill
            active={difficulty === "normal"}
            onClick={() => difficulty !== "normal" && restart("normal")}
          >
            רגיל
          </Pill>
          <Pill
            active={difficulty === "hard"}
            onClick={() => difficulty !== "hard" && restart("hard")}
          >
            קשה
          </Pill>
        </div>
        <span className="tabular text-text-muted text-[14px]">
          {index + 1}/{session.length}
        </span>
      </div>

      <div
        className="h-2 rounded-pill bg-surface-2 overflow-hidden"
        role="progressbar"
        aria-valuenow={Math.round(progress)}
      >
        <div
          className="h-full bg-brand transition-[width] duration-300 ease-out"
          style={{ width: `${progress}%` }}
        />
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
                {index + 1 === session.length ? "סיום" : "השאלה הבאה"}
              </Button>
            </Card>
          )}
        </>
      )}
    </div>
  );
}
