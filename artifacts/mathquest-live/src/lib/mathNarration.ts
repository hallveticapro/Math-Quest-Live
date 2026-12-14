import type { MathProblem } from "../mathEngine";

const denominators: Record<string, string> = {
  2: "half", 3: "third", 4: "fourth", 5: "fifth", 6: "sixth", 7: "seventh",
  8: "eighth", 9: "ninth", 10: "tenth", 12: "twelfth", 100: "hundredth", 1000: "thousandth",
};

const symbols: Record<string, string> = {
  "□": "blank", "×": "times", "÷": "divided by", "+": "plus", "=": "equals",
  ">": "is greater than", "<": "is less than", "°": "degrees",
};

export function speakMath(text: string) {
  return text
    .replace(/°F\b/g, " degrees Fahrenheit")
    .replace(/(\d+)n\b/g, "$1 times n")
    .replace(/\(([^()]*[+×÷−-][^()]*)\)/g, " open parenthesis $1 close parenthesis ")
    .replace(/(\d+) (\d+\/\d+)/g, "$1 and $2")
    .replace(/(\d+)\/(\d+)/g, (_, top: string, bottom: string) => {
      const name = denominators[bottom];
      if (!name) return `${top} over ${bottom}`;
      const unit = top === "1" ? name : bottom === "2" ? "halves" : name + "s";
      return `${top} ${unit}`;
    })
    .replace(/\s+-\s+/g, " minus ")
    .replace(/[□×÷+=<>°]/g, symbol => ` ${symbols[symbol]} `)
    .replace(/\s+([.,?!])/g, "$1")
    .replace(/\s+/g, " ")
    .trim();
}

export function mathNarration({ prompt, richDisplay, choices }: Pick<MathProblem, "prompt" | "richDisplay" | "choices">) {
  const parts = [prompt];
  for (const item of richDisplay ?? []) {
    if (item.type !== "table") continue;
    if (item.caption) parts.push(`${item.caption}.`);
    for (const row of item.rows) {
      if (item.headers[1] === "Output") {
        parts.push(`Input ${row[0]}, output ${row[1] === "?" ? "blank" : row[1]}.`);
      } else if (item.headers[1] === "Equivalent measure") {
        parts.push(`${row[0]} equals ${row[1]}.`);
      } else {
        parts.push(`${row.join(", ")}.`);
      }
    }
  }
  choices.forEach((choice, index) => parts.push(`Choice ${"ABCD"[index]}, ${choice}.`));
  return speakMath(parts.join(" "));
}
