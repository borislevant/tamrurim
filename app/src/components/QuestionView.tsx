import { useState } from "react";
import { Card } from "@/components/Card";
import { OptionButton, type OptionState } from "@/components/OptionButton";
import { asset } from "@/lib/asset";
import type { TheoryQuestion } from "@/data/types";

interface QuestionViewProps {
  question: TheoryQuestion;
  // Currently selected option index, or null.
  selected: number | null;
  // When set, the question is in "feedback" mode (theory practice): the correct
  // option is highlighted and the rest dimmed. Omit for exam mode (no feedback).
  reveal?: boolean;
  disabled?: boolean;
  onSelect: (index: number) => void;
}

// Optional question image (official gov.il JPG, localized). Runtime-cached by the
// service worker; falls back gracefully if it ever fails to load.
function QuestionImage({ src, alt }: { src: string; alt: string }) {
  const [failed, setFailed] = useState(false);
  if (failed) return null;
  return (
    <Card className="p-3 flex items-center justify-center bg-white">
      <img
        src={asset(src)}
        alt={alt}
        loading="lazy"
        onError={() => setFailed(true)}
        className="max-h-48 w-auto object-contain"
      />
    </Card>
  );
}

export function QuestionView({
  question,
  selected,
  reveal = false,
  disabled = false,
  onSelect,
}: QuestionViewProps) {
  function optionState(i: number): OptionState {
    if (!reveal) return "idle";
    if (i === question.correctIndex) return "correct";
    if (i === selected) return "incorrect";
    return "dimmed";
  }

  return (
    <div className="flex flex-col gap-4">
      {question.image && (
        <QuestionImage src={question.image} alt={question.question} />
      )}

      <p className="text-[17px] font-semibold leading-relaxed">
        {question.question}
      </p>

      <div role="radiogroup" aria-label="אפשרויות" className="flex flex-col gap-3">
        {question.options.map((option, i) => (
          <OptionButton
            key={i}
            state={optionState(i)}
            selected={selected === i}
            disabled={disabled}
            onClick={() => onSelect(i)}
          >
            {option}
          </OptionButton>
        ))}
      </div>
    </div>
  );
}
