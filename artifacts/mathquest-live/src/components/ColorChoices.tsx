import { Check } from "lucide-react";
import { applyColorScheme, COLOR_SCHEMES, type ColorSchemeId } from "../colorSchemes";
import { playClick } from "../lib/sounds";

export function ColorChoices({ selected, onSelect, preview = false }: {
  selected: ColorSchemeId;
  onSelect: (id: ColorSchemeId) => void;
  preview?: boolean;
}) {
  return (
    <div className="color-choices">
      {COLOR_SCHEMES.map(({ id, colors, name, description }) => (
        <button key={id}
          className="mq-focus pick-option color-option"
          onClick={() => {
            playClick();
            onSelect(id);
            applyColorScheme(id);
          }}
          aria-pressed={selected === id}
          aria-description={description}
          onFocus={() => preview && applyColorScheme(id)}
          onBlur={() => preview && applyColorScheme(selected)}
          onMouseEnter={() => preview && applyColorScheme(id)}
          onMouseLeave={() => preview && applyColorScheme(selected)}
          data-testid={`button-${preview ? "color-scheme" : "settings-color"}-${id}`}>
          <span className="swatches" aria-hidden="true">
            {[colors.background, colors.surfaceStrong, colors.primary, colors.secondary, colors.heading].map((color, i) =>
              <span key={i} style={{ backgroundColor: color }} />)}
          </span>
          <span>{name}</span>
          {selected === id && <Check className="pick-check" aria-hidden="true" />}
        </button>
      ))}
    </div>
  );
}
