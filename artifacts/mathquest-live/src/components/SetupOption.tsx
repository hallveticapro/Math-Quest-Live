import { Check } from "lucide-react";
import type { ReactNode } from "react";
import { playClick } from "../lib/sounds";

export function SetupOption({ id, selected, onPick, children, group = "setup-choice", description, onPreview }: {
  id: string;
  selected: boolean;
  onPick: () => void;
  children: ReactNode;
  group?: "setup-choice" | "color-scheme";
  description?: string;
  onPreview?: (active: boolean) => void;
}) {
  return <label className={group === "color-scheme" ? "pick-option color-option" : "pick-option"}>
    <input
      type="radio"
      name={group}
      value={id}
      checked={selected}
      aria-description={description}
      data-testid={`button-${id}`}
      className="mq-focus pick-radio"
      onChange={() => { playClick(); onPick(); }}
      onKeyDown={event => {
        if (event.key === "Enter") event.currentTarget.click();
      }}
      onFocus={() => onPreview?.(true)}
      onBlur={() => onPreview?.(false)}
      onMouseEnter={() => onPreview?.(true)}
      onMouseLeave={() => onPreview?.(false)}
    />
    {children}
    {selected && <Check className="pick-check" aria-hidden="true" />}
  </label>;
}
