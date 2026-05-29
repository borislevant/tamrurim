import { useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Button } from "@/components/Button";
import { Card } from "@/components/Card";
import { ExamTimer } from "@/components/ExamTimer";
import { QuestionNavGrid } from "@/components/QuestionNavGrid";
import { QuestionView } from "@/components/QuestionView";
import { QUESTIONS } from "@/data/questions";
import type { ExamAttempt } from "@/data/types";
import { buildExam, EXAM_CONFIG, gradeExam, type ExamResult } from "@/engine/exam";
import { useRecordQuestionAnswer, useSaveExam } from "@/store/useProgress";

type Phase = "config" | "exam" | "results";

export function Exam() {
  const [phase, setPhase] = useState<Phase>("config");
  const [seed, setSeed] = useState(0);
  const [index, setIndex] = useState(0);
  const [answers, setAnswers] = useState<(number | null)[]>([]);
  const [flagged, setFlagged] = useState<boolean[]>([]);
  const [showNav, setShowNav] = useState(false);
  const [result, setResult] = useState<ExamResult | null>(null);
  const [startedAt, setStartedAt] = useState(0);

  const saveExam = useSaveExam();
  const recordQuestion = useRecordQuestionAnswer();
  const navigate = useNavigate();

  const questions = useMemo(
    () => buildExam(QUESTIONS),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [seed],
  );

  function start() {
    setIndex(0);
    setAnswers(Array(questions.length).fill(null));
    setFlagged(Array(questions.length).fill(false));
    setResult(null);
    setShowNav(false);
    setStartedAt(Date.now());
    setPhase("exam");
  }

  function choose(optionIndex: number) {
    setAnswers((prev) => {
      const next = prev.slice();
      next[index] = optionIndex;
      return next;
    });
  }

  function toggleFlag() {
    setFlagged((prev) => {
      const next = prev.slice();
      next[index] = !next[index];
      return next;
    });
  }

  function submit() {
    const graded = gradeExam(questions, answers);
    setResult(graded);
    setPhase("results");

    // Feed every answered question into the adaptive scheduler so the exam also
    // sharpens the theory deck's weak-point targeting.
    questions.forEach((q, i) => {
      if (answers[i] !== null) {
        recordQuestion.mutate({
          questionId: q.id,
          isCorrect: answers[i] === q.correctIndex,
          mode: "exam",
        });
      }
    });

    const durationSec = Math.round((Date.now() - startedAt) / 1000);
    const attempt: ExamAttempt = {
      id: crypto.randomUUID(),
      score: graded.score,
      total: graded.total,
      passed: graded.passed,
      durationSec,
      breakdown: graded.breakdown,
      createdAt: Date.now(),
    };
    saveExam.mutate(attempt);
  }

  // --- Config ---
  if (phase === "config") {
    return (
      <div className="flex flex-col gap-5">
        <h1 className="font-heading text-[24px] font-bold">מבחן סימולציה</h1>
        <Card className="p-5 flex flex-col gap-3">
          <p className="text-text-muted text-[15px] leading-relaxed">
            מבחן בסגנון מבחן התיאוריה האמיתי, משאלות המאגר הרשמי. ללא משוב בין
            השאלות — בדיוק כמו במבחן.
          </p>
          <ul className="flex flex-col gap-2 text-[15px]">
            <li className="flex justify-between border-b border-border pb-2">
              <span className="text-text-muted">שאלות</span>
              <span className="tabular font-semibold">
                {EXAM_CONFIG.questionCount}
              </span>
            </li>
            <li className="flex justify-between border-b border-border pb-2">
              <span className="text-text-muted">זמן</span>
              <span className="tabular font-semibold">
                {EXAM_CONFIG.durationSec / 60} דקות
              </span>
            </li>
            <li className="flex justify-between">
              <span className="text-text-muted">ציון מעבר</span>
              <span className="tabular font-semibold">
                {EXAM_CONFIG.passThreshold}/{EXAM_CONFIG.questionCount}
              </span>
            </li>
          </ul>
        </Card>
        <Button size="lg" onClick={start}>
          התחל מבחן
        </Button>
      </div>
    );
  }

  // --- Results ---
  if (phase === "results" && result) {
    const minutes = Math.floor((Date.now() - startedAt) / 60000);
    return (
      <ExamResults
        result={result}
        minutes={minutes}
        onRetry={() => {
          setSeed((s) => s + 1);
          setPhase("config");
        }}
        onPracticeMistakes={() => {
          const missedIds = result.missed.map((q) => q.id);
          navigate("/theory", { state: { seedIds: missedIds } });
        }}
      />
    );
  }

  // --- In-exam ---
  const q = questions[index];
  const answeredCount = answers.filter((a) => a !== null).length;

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between">
        <span className="tabular text-text-muted text-[14px]">
          שאלה {index + 1}/{questions.length}
        </span>
        <ExamTimer
          durationSec={EXAM_CONFIG.durationSec}
          onExpire={submit}
          running={phase === "exam"}
        />
      </div>

      <div
        className="h-1.5 rounded-pill bg-surface-2 overflow-hidden"
        role="progressbar"
        aria-valuenow={answeredCount}
        aria-valuemax={questions.length}
      >
        <div
          className="h-full bg-brand transition-[width] duration-300 ease-out"
          style={{ width: `${(answeredCount / questions.length) * 100}%` }}
        />
      </div>

      <QuestionView
        question={q}
        selected={answers[index]}
        onSelect={choose}
      />

      <div className="flex items-center gap-2">
        <Button
          variant={flagged[index] ? "primary" : "secondary"}
          onClick={toggleFlag}
          className="flex-1"
        >
          {flagged[index] ? "🚩 מסומנת" : "סמן לעיון מאוחר"}
        </Button>
        <Button
          variant="secondary"
          onClick={() => setShowNav((v) => !v)}
          aria-label="ניווט בין שאלות"
        >
          ☰
        </Button>
      </div>

      {showNav && (
        <Card className="p-4">
          <QuestionNavGrid
            total={questions.length}
            current={index}
            answered={answers.map((a) => a !== null)}
            flagged={flagged}
            onJump={(i) => {
              setIndex(i);
              setShowNav(false);
            }}
          />
        </Card>
      )}

      <div className="flex gap-3">
        <Button
          variant="secondary"
          disabled={index === 0}
          onClick={() => setIndex((i) => Math.max(0, i - 1))}
          className="flex-1"
        >
          הקודם
        </Button>
        {index < questions.length - 1 ? (
          <Button onClick={() => setIndex((i) => i + 1)} className="flex-1">
            הבא
          </Button>
        ) : (
          <Button onClick={submit} className="flex-1">
            סיים מבחן
          </Button>
        )}
      </div>
    </div>
  );
}

interface ExamResultsProps {
  result: ExamResult;
  minutes: number;
  onRetry: () => void;
  onPracticeMistakes: () => void;
}

function ExamResults({
  result,
  minutes,
  onRetry,
  onPracticeMistakes,
}: ExamResultsProps) {
  const { score, total, passed, breakdown, missed } = result;
  return (
    <div className="flex flex-col gap-5">
      <div className="text-center pt-2">
        <span className={cnBadge(passed)}>
          {passed ? "עברת! 🎉" : "לא עברת"}
        </span>
        <div className="tabular font-heading text-[56px] font-bold mt-3">
          {score}/{total}
        </div>
        <p className="text-text-muted text-[14px]">זמן: {minutes} דקות</p>
      </div>

      <section>
        <h2 className="font-heading font-semibold text-[16px] mb-2">
          לפי נושא
        </h2>
        <div className="flex flex-col gap-2">
          {Object.entries(breakdown).map(([topic, b]) => {
            const ratio = b.total ? b.correct / b.total : 0;
            return (
              <div key={topic} className="flex flex-col gap-1">
                <div className="flex justify-between text-[13px]">
                  <span>{topic}</span>
                  <span className="tabular text-text-muted">
                    {b.correct}/{b.total}
                  </span>
                </div>
                <div className="h-2 rounded-pill bg-surface-2 overflow-hidden">
                  <div
                    className="h-full bg-brand"
                    style={{ width: `${ratio * 100}%` }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {missed.length > 0 && (
        <section>
          <h2 className="font-heading font-semibold text-[16px] mb-2">
            טעויות ({missed.length})
          </h2>
          <div className="flex flex-col gap-2">
            {missed.map((q) => (
              <Card key={q.id} className="p-3 flex flex-col gap-1">
                <p className="text-[14px] leading-relaxed">{q.question}</p>
                <p className="text-success text-[13px]">
                  {q.options[q.correctIndex]}
                </p>
              </Card>
            ))}
          </div>
        </section>
      )}

      <div className="flex flex-col gap-3">
        {missed.length > 0 && (
          <Button onClick={onPracticeMistakes}>תרגל את הטעויות</Button>
        )}
        <div className="flex gap-3">
          <Button variant="secondary" onClick={onRetry} className="flex-1">
            מבחן חדש
          </Button>
          <Link to="/" className="flex-1">
            <Button variant="ghost" className="w-full">
              בית
            </Button>
          </Link>
        </div>
      </div>
    </div>
  );
}

function cnBadge(passed: boolean): string {
  return [
    "inline-block rounded-pill px-4 py-1.5 font-heading font-bold text-[16px]",
    passed ? "bg-success-tint text-success" : "bg-danger-tint text-danger",
  ].join(" ");
}
