import { applyColorScheme, COLOR_SCHEMES, type ColorSchemeId } from "../colorSchemes";
import { SetupOption } from "./SetupOption";

export function ColorChoices({ selected, onSelect, preview = false }: {
  selected: ColorSchemeId;
  onSelect: (id: ColorSchemeId) => void;
  preview?: boolean;
}) {
  return (
    <div className="color-choices" role="radiogroup"
      aria-labelledby={preview ? "setup-title" : undefined} aria-label={preview ? undefined : "Color Scheme"}>
      {COLOR_SCHEMES.map(({ id, colors, name, description }) => (
        <SetupOption key={id} group="color-scheme" id={`${preview ? "color-scheme" : "settings-color"}-${id}`}
          selected={selected === id} description={description}
          onPick={() => { onSelect(id); applyColorScheme(id); }}
          onPreview={preview ? active => applyColorScheme(active ? id : selected) : undefined}>
          <span className="swatches" aria-hidden="true">
            {[colors.background, colors.surfaceStrong, colors.primary, colors.secondary, colors.heading].map((color, i) =>
              <span key={i} style={{ backgroundColor: color }} />)}
          </span>
          <span>{name}</span>
        </SetupOption>
      ))}
    </div>
  );
}
