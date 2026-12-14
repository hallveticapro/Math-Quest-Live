import { Check } from "lucide-react";
import { DIFFICULTY_OPTIONS } from "../math/floridaBestMath";
import { playClick } from "../lib/sounds";

export function ChallengeChoices({ level, onSelect, prefix }: {
  level: string;
  onSelect: (value: string) => void;
  prefix: "quick-start" | "settings-difficulty";
}) {
  return <div className="quick-options">
    {DIFFICULTY_OPTIONS.map(option => (
      <button key={option.key} className="mq-focus quick-option"
        aria-pressed={level === option.value}
        onClick={() => { playClick(); onSelect(option.value); }}
        data-testid={`button-${prefix}-${option.key}`}>
        <strong>{option.label}</strong>
        <span>{option.key === "extreme" ? "Advanced " : ""}Grade {option.gradeBand}</span>
        {level === option.value && <Check aria-hidden="true" />}
      </button>
    ))}
  </div>;
}
