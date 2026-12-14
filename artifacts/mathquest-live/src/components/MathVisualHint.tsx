import type { RichMathDisplay } from "../mathEngine";
import { MathInlineText } from "./MathRichDisplay";
import "./mathVisualHint.css";

type Fraction = Extract<RichMathDisplay, { type: "fraction" }>;
type Shape = Extract<RichMathDisplay, { type: "rectangle" | "prism" }>;

function gridLines(columns: number, rows: number) {
  const vertical = Array.from({ length: columns - 1 }, (_, i) => `M${i + 1} 0v${rows}`);
  const horizontal = Array.from({ length: rows - 1 }, (_, i) => `M0 ${i + 1}h${columns}`);
  return vertical.join("") + horizontal.join("");
}

function FractionStrips({ parts }: { parts: Fraction[] }) {
  const count = Math.max(...parts.map(item => Math.ceil(Number(item.numerator) / Number(item.denominator))));
  return <div className="hint-visual fraction-strips">
    {parts.map(({ numerator, denominator, label }, i) => {
      const n = Number(numerator);
      const d = Number(denominator);
      return <div className="strip-row" key={i} role="img"
        aria-label={`${label ?? "Fraction"}. Each whole has ${d} equal parts. ${n} shaded in all.`}>
        <MathInlineText text={`${n}/${d}`} />
        <div className="strip-wholes">
          {Array.from({ length: count }, (_, unit) => (
            <svg key={unit} className="strip" viewBox={`0 0 ${d} 1`} preserveAspectRatio="none" aria-hidden="true">
              <rect width={Math.max(0, Math.min(d, n - unit * d))} height="1" fill="currentColor" />
              <path d={gridLines(d, 1)} className="strip-marks" />
            </svg>
          ))}
        </div>
      </div>;
    })}
  </div>;
}

function Hundredths({ parts }: { parts: Fraction[] }) {
  return <div className="hint-visual shape-pair">
    {parts.map(({ numerator, denominator }, i) => {
      const shaded = Number(numerator) * (100 / Number(denominator));
      const rows = Math.floor(shaded / 10);
      return <figure key={i} role="img" aria-label={`${numerator} over ${denominator} shades ${shaded} of 100 squares.`}>
        <svg className="hundred-grid" viewBox="0 0 10 10" aria-hidden="true">
          <rect width="10" height={rows} fill="currentColor" />
          <rect width={shaded % 10} height="1" y={rows} fill="currentColor" />
          <path d={gridLines(10, 10)} className="strip-marks" />
        </svg>
        <figcaption><MathInlineText text={`${numerator}/${denominator}`} /></figcaption>
      </figure>;
    })}
  </div>;
}

function Face({ columns, rows, transform, opacity = 0.38, perimeter = false }: {
  columns: number; rows: number; transform: string; opacity?: number; perimeter?: boolean;
}) {
  return <g transform={transform} stroke="currentColor">
    <rect width={columns} height={rows} fill="currentColor" fillOpacity={perimeter ? 0.1 : opacity}
      strokeWidth={perimeter ? 3.5 : 1.6} vectorEffect="non-scaling-stroke" />
    <path d={gridLines(columns, rows)} fill="none" strokeOpacity={perimeter ? 0.2 : 0.8}
      strokeWidth="1" vectorEffect="non-scaling-stroke" />
  </g>;
}

function UnitShapes({ shapes }: { shapes: Shape[] }) {
  const projected = shapes.map(shape => {
    const depth = shape.type === "prism" ? shape.width : 0;
    const height = shape.type === "prism" ? shape.height : shape.width;
    const rise = depth * 0.44;
    return { shape, depth, height, rise, w: shape.length + 0.64 * depth, h: height + rise };
  });
  const maxWidth = Math.max(...projected.map(item => item.w));
  const maxHeight = Math.max(...projected.map(item => item.h));

  return <div className="hint-visual shape-pair">
    {projected.map(({ shape, height, depth, rise, w, h }, index) => {
      const name = shapes.length === 1 ? "" : `${"AB"[index]} · `;
      const dimensions = shape.type === "prism" ? [shape.length, shape.width, shape.height] : [shape.length, shape.width];
      const perimeter = shape.type === "rectangle" && shape.perimeter;
      return <figure key={index}>
        <svg viewBox={`${(w - maxWidth) / 2 - 0.5} ${h - maxHeight - 0.5} ${maxWidth + 1} ${maxHeight + 1}`}
          role="img" aria-label={perimeter ? "The outside edge is highlighted." : depth ? "Each small cube is one cubic unit." : "Each square is one square unit."}>
          <Face columns={shape.length} rows={height} perimeter={perimeter} transform={`translate(0 ${rise})`} />
          {depth > 0 && <>
            <Face columns={shape.length} rows={depth} opacity={0.68} transform={`matrix(1 0 .64 -.44 0 ${rise})`} />
            <Face columns={depth} rows={height} opacity={0.15} transform={`matrix(.64 -.44 0 1 ${shape.length} ${rise})`} />
          </>}
        </svg>
        <figcaption>{name}{dimensions.join(" by ")}</figcaption>
      </figure>;
    })}
  </div>;
}

function CoordinateMap({ x, y }: { x: number; y: number }) {
  return <svg className="hint-visual coordinate-map" viewBox="-1.5 -1.2 13.1 12.7" role="img"
    aria-label={`Start at zero, move ${x} right, then ${y} up.`}>
    <path d={gridLines(10, 10) + "M0 0H10V10"} stroke="currentColor" fill="none" opacity=".35" strokeWidth=".05" />
    <path d="M0 -.4V10H10.6" fill="none" stroke="currentColor" strokeWidth=".14" />
    <path d={`M0 10H${x}V${10 - y}`} fill="none" stroke="var(--mq-heading)" strokeWidth=".21" strokeDasharray=".45 .18" />
    <circle cy="10" r=".24" fill="currentColor" />
    <circle cx={x} cy={10 - y} r=".38" fill="var(--mq-heading)" stroke="var(--mq-background)" strokeWidth=".12" />
    <g fill="currentColor" fontSize="1.14" fontWeight="800">
      <text x="-1" y="11.2">0</text><text x="10.8" y="10.35">x</text><text x="-1.1" y="0">y</text>
    </g>
  </svg>;
}

function AngleModel({ total, known }: { total: number; known: number[] }) {
  const parts = known.length ? [...known, total - known.reduce((a, b) => a + b, 0)] : [total];
  const label = known.length ? [...known.map(n => `${n}°`), "?"].join(" + ") + ` = ${total}°` : `${total}°`;
  return <figure className="hint-visual angle-model">
    <svg viewBox="-54 -54 108 108" aria-hidden="true">
      <circle r="46" fill="none" stroke="currentColor" strokeWidth="1.2" opacity=".45" />
      <path d="M-50 0H50M0 -50V50" stroke="currentColor" strokeDasharray="3 2" strokeWidth="1.25" opacity=".65" />
      {parts.map((degrees, index) => {
        const start = parts.slice(0, index).reduce((a, b) => a + b, 0);
        const unknown = known.length > 0 && index === known.length;
        return <g key={index} transform={`rotate(${start - 90})`}>
          <circle r="30" fill="none" pathLength="360" strokeDasharray={`${degrees} 360`}
            strokeWidth="30" stroke={unknown ? "var(--mq-heading)" : "currentColor"} opacity={index === 1 && !unknown ? 0.42 : 0.76} />
          <path d="M0 0H47" stroke="var(--mq-text)" strokeWidth="1.8" />
        </g>;
      })}
      <path d="M0 0H47" transform={`rotate(${total - 90})`} stroke="var(--mq-text)" strokeWidth="1.8" />
      <circle r="3" fill="var(--mq-text)" />
    </svg>
    <figcaption>{label}</figcaption>
  </figure>;
}

export function MathVisualHint({ items }: { items?: RichMathDisplay[] }) {
  const first = items?.[0];
  if (!first || !items) return null;
  if (first.type === "angle") return <AngleModel {...first} />;
  if (first.type === "point") return <CoordinateMap {...first} />;
  const shapes = items.filter(item => item.type === "rectangle" || item.type === "prism");
  if (shapes.length) return <UnitShapes shapes={shapes} />;
  const parts = items.filter(item => item.type === "fraction");
  if (!parts.length) return null;
  return parts.some(part => Number(part.denominator) === 100) ? <Hundredths parts={parts} /> : <FractionStrips parts={parts} />;
}
