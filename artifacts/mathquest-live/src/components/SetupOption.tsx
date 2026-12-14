import { Check } from "lucide-react";
import type { KeyboardEvent, ReactNode } from "react";
import { playClick } from "../lib/sounds";

function navigateOptions(event: KeyboardEvent<HTMLInputElement>) {
  if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
  const { currentTarget, key } = event;
  if (key === "Enter") return currentTarget.click();
  if (!key.startsWith("Arrow") && key !== "Home" && key !== "End") return;
  const options = currentTarget.closest('[role="radiogroup"]')?.querySelectorAll<HTMLInputElement>('input[type="radio"]');
  if (!options?.length) return;
  const first = options[0];
  const last = options[options.length - 1];
  const backward = key === "ArrowLeft" || key === "ArrowUp";
  const forward = key === "ArrowRight" || key === "ArrowDown";
  const toFirst = key === "Home" || (forward && currentTarget === last);
  const toLast = key === "End" || (backward && currentTarget === first);
  if (!toFirst && !toLast) return;
  event.preventDefault();
  const next = toFirst ? first : last;
  next.focus({ preventScroll: true });
  next.click();
  next.scrollIntoView({ block: "nearest" });
}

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
      onKeyDown={navigateOptions}
      onFocus={() => onPreview?.(true)}
      onBlur={() => onPreview?.(false)}
      onMouseEnter={() => onPreview?.(true)}
      onMouseLeave={() => onPreview?.(false)}
    />
    {children}
    {selected && <Check className="pick-check" aria-hidden="true" />}
  </label>;
}
