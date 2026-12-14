import assert from "node:assert/strict";
import test from "node:test";
import { uniqueChoices } from "../../src/math/engineCore";
import { GRADE3_GENERATORS } from "../../src/math/generators/grade3";
import { GRADE4_GENERATORS } from "../../src/math/generators/grade4";
import { GRADE5_GENERATORS } from "../../src/math/generators/grade5";
import { GRADE5_EXTREME_GENERATORS } from "../../src/math/generators/grade5Extreme";
import { DIFFICULTY_OPTIONS } from "../../src/math/floridaBestMath";
import { generateMathProblemForSkillId } from "../../src/mathEngine";

function withRandom<T>(values: number[], action: () => T): T {
  const original = Math.random;
  let index = 0;
  let seed = 123456789;
  Math.random = () => {
    if (index < values.length) return values[index++];
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  try {
    return action();
  } finally {
    Math.random = original;
  }
}

function chooseInteger(value: number, min: number, max: number) {
  return (value - min + 0.25) / (max - min + 1);
}

function assertNumericChoices(
  answer: number,
  correct: string,
  wrong: string[],
) {
  const choices = uniqueChoices(correct, wrong);
  assert.equal(choices.length, 4);
  assert.equal(choices.filter((choice) => Number(choice) === answer).length, 1);
  assert.equal(new Set(choices.map(Number)).size, 4);
}

test("Grade 3 temperatures describe a change, with a matching operation and scale", () => {
  for (let start = 45; start <= 68; start++) {
    for (let change = 5; change <= 18; change++) {
      for (const cooling of [true, false]) {
        const problem = withRandom(
          [
            0.9,
            chooseInteger(start, 45, 68),
            chooseInteger(change, 5, 18),
            cooling ? 0 : 0.9,
          ],
          GRADE3_GENERATORS.g3MeasurementMassVolume,
        );
        assert.doesNotMatch(problem.prompt, /bag|recipe/i);
        assert.match(problem.prompt, cooling ? /drops/i : /rises/i);
        assert.match(problem.prompt, /Fahrenheit/);
        assert.match(problem.hint, cooling ? /subtract/i : /add/i);
        const expected = cooling ? start - change : start + change;
        assert.equal(problem.correctAnswer, `${expected}°F`, problem.prompt);
        const choices = uniqueChoices(
          problem.correctAnswer,
          problem.wrongAnswers,
        );
        assert.equal(new Set(choices).size, 4);
        for (const choice of choices) assert.match(choice, /^\d+°F$/);
      }
    }
  }
});

test("Grade 3 measurement comparisons cover ties and one-unit differences", () => {
  for (const [index, unit, a1, a2, b1, b2] of [
    [0, "gram", 120, 450, 80, 320],
    [1, "milliliter", 150, 600, 75, 350],
  ] as const) {
    for (const [first, second] of [
      [201, 201],
      [201, 200],
      [200, 201],
      [200, 247],
    ]) {
      const problem = withRandom(
        [
          chooseInteger(index, 0, 2),
          chooseInteger(first, a1, a2),
          chooseInteger(second, b1, b2),
          0.1,
        ],
        GRADE3_GENERATORS.g3MeasurementMassVolume,
      );
      const difference = Math.abs(first - second);
      assert.equal(
        problem.correctAnswer,
        `${difference} ${unit}${difference === 1 ? "" : "s"}`,
      );
      if (difference === 0) assert.doesNotMatch(problem.prompt, /larger|more/);
      if (unit === "milliliter")
        assert.doesNotMatch(problem.prompt, /supply bag/);
    }
  }
  const equalLengths = withRandom(
    [chooseInteger(22, 12, 48), chooseInteger(22, 8, 36), 0.1],
    GRADE3_GENERATORS.g3MeasurementLength,
  );
  assert.doesNotMatch(equalLengths.prompt, /longer/);
  assert.equal(equalLengths.correctAnswer, "0 inches");
});

test("every grade 5 power-of-ten input keeps the exact decimal result", () => {
  for (let tenths = 12; tenths <= 98; tenths += 1) {
    for (const hundredth of [true, false]) {
      for (const multiply of [true, false]) {
        const problem = withRandom(
          [
            chooseInteger(tenths, 12, 98),
            hundredth ? 0 : 0.75,
            multiply ? 0 : 0.75,
          ],
          GRADE5_GENERATORS.g5DecimalPowerOfTen,
        );
        const denominator = hundredth ? 100 : 10;
        const expected = multiply
          ? tenths / (10 * denominator)
          : (tenths * denominator) / 10;
        assert.equal(Number(problem.correctAnswer), expected, problem.prompt);
        assertNumericChoices(
          expected,
          problem.correctAnswer,
          problem.wrongAnswers,
        );
      }
    }
  }
});

test("every rounding input follows decimal half-up rounding at each target place", () => {
  for (let thousandths = 1000; thousandths <= 99999; thousandths += 1) {
    for (let decimals = 0; decimals <= 2; decimals += 1) {
      const problem = withRandom(
        [
          chooseInteger(thousandths, 1000, 99999),
          chooseInteger(decimals, 0, 2),
        ],
        GRADE5_GENERATORS.g5DecimalRounding,
      );
      const digits = problem.prompt
        .match(/Round ([\d.]+) /)![1]
        .replace(".", "");
      const cut = digits.length - 3 + decimals;
      const roundedDigits =
        Number(digits.slice(0, cut)) + (Number(digits[cut]) >= 5 ? 1 : 0);
      const expected = roundedDigits / 10 ** decimals;
      assert.equal(Number(problem.correctAnswer), expected, problem.prompt);
      if (thousandths % 10 === 5) {
        assertNumericChoices(
          expected,
          problem.correctAnswer,
          problem.wrongAnswers,
        );
      }
    }
  }
});

test("decimal ties round upward in the direction described by the hint", () => {
  const cases = [
    { thousandths: 1150, decimals: 1, expected: "1.2" },
    { thousandths: 4025, decimals: 2, expected: "4.03" },
    { thousandths: 99500, decimals: 0, expected: "100" },
  ];
  for (const { thousandths, decimals, expected } of cases) {
    const problem = withRandom(
      [chooseInteger(thousandths, 1000, 99999), chooseInteger(decimals, 0, 2)],
      GRADE5_GENERATORS.g5DecimalRounding,
    );
    assert.equal(problem.correctAnswer, expected, problem.prompt);
  }
});

test("advanced power-of-ten combinations are exact within grade 5 decimal precision", () => {
  for (let tenths = 12; tenths <= 98; tenths += 1) {
    for (const firstIsTenth of [true, false]) {
      const problem = withRandom(
        [chooseInteger(tenths, 12, 98), firstIsTenth ? 0 : 0.75],
        GRADE5_EXTREME_GENERATORS.g5ExtremeDecimalPowerOfTen,
      );
      const value = Number(problem.prompt.match(/with ([\d.]+) energy/)?.[1]);
      assert.equal(value * 10, tenths);
      const expectedThousandths = firstIsTenth
        ? tenths * 1000 + tenths
        : tenths * 10000 + tenths * 10;
      const expected = expectedThousandths / 1000;
      assert.equal(Number(problem.correctAnswer), expected, problem.prompt);
      assertNumericChoices(
        expected,
        problem.correctAnswer,
        problem.wrongAnswers,
      );
    }
  }
});

test("advanced translated expressions stay within nonnegative grade 5 arithmetic", () => {
  for (let a = 5; a <= 14; a += 1) {
    for (let b = 3; b <= 9; b += 1) {
      for (let c = 2; c <= 6; c += 1) {
        const problem = withRandom(
          [
            chooseInteger(a, 5, 14),
            chooseInteger(b, 3, 9),
            chooseInteger(c, 2, 6),
            0.999,
          ],
          GRADE5_EXTREME_GENERATORS.g5ExtremeExpressionTranslationEvaluate,
        );
        const subtract = Number(problem.prompt.match(/subtract (\d+)/)?.[1]);
        const expected = (a + b) * c - subtract;
        assert.ok(expected >= 0, problem.prompt);
        assert.equal(Number(problem.correctAnswer), expected, problem.prompt);
      }
    }
  }
});

test("equivalent numeric and fraction choices cannot become competing answers", () => {
  const cases = [
    {
      correct: "0.10",
      wrong: ["0.1", "1/10", "0.2", "0.3", "0.4"],
      expected: 0.1,
    },
    { correct: "2/4", wrong: ["1/2", "0.5", "3/4", "1/4", "1"], expected: 0.5 },
    {
      correct: "1 1/2 cups",
      wrong: ["3/2 cups", "1.5 cups", "2 cups", "3 cups", "4 cups"],
      expected: 1.5,
    },
    {
      correct: "1,200",
      wrong: ["1200", "1200.0", "1,201", "1,202", "1,203"],
      expected: 1200,
    },
  ];
  for (const { correct, wrong, expected } of cases) {
    const choices = uniqueChoices(correct, wrong);
    const numeric = choices.map((choice) => {
      const text = choice.replaceAll(",", "").replace(/ cups$/, "");
      const mixed = text.match(/^(\d+) (\d+)\/(\d+)$/);
      if (mixed) return Number(mixed[1]) + Number(mixed[2]) / Number(mixed[3]);
      const fraction = text.match(/^(\d+)\/(\d+)$/);
      return fraction
        ? Number(fraction[1]) / Number(fraction[2])
        : Number(text);
    });
    assert.ok(choices.includes(correct));
    assert.equal(
      numeric.filter((value) => value === expected).length,
      1,
      choices.join(", "),
    );
    assert.equal(new Set(numeric).size, 4, choices.join(", "));
  }
});

test("equivalent expanded sums cannot become competing answers", () => {
  const choices = uniqueChoices("12 + 1/10 + 1/100 + 1/1000", [
    "12 + 1/100 + 1/10 + 1/1000",
    "12.111",
    "12 + 1/10 + 1/1000 + 1/100",
    "12.1",
    "12.01",
    "12.001",
  ]);
  assert.ok(choices.includes("12 + 1/10 + 1/100 + 1/1000"));
  assert.equal(choices.length, 4);
  assert.deepEqual(
    new Set(choices),
    new Set(["12 + 1/10 + 1/100 + 1/1000", "12.1", "12.01", "12.001"]),
  );
});

function observableValue(choice: string): string {
  const terms = choice.split(" + ");
  let sum = 0;
  let unit = "";
  for (const term of terms) {
    const match = term
      .replaceAll(",", "")
      .match(
        /^(\$?)(-?\d+(?:\.\d+)?)(?: (\d+)\/(\d+)|\/(\d+))?([a-zA-Z°²³ ]*)$/,
      );
    if (!match) return choice;
    const [
      ,
      currency,
      whole,
      numerator,
      mixedDenominator,
      denominator,
      suffix,
    ] = match;
    const termUnit = currency + suffix;
    if (terms.length > 1 && termUnit.trim()) return choice;
    unit = termUnit;
    sum += numerator
      ? Number(whole) + Number(numerator) / Number(mixedDenominator)
      : denominator
        ? Number(whole) / Number(denominator)
        : Number(whole);
  }
  return `${unit}|${sum.toFixed(9)}`;
}

test("every registered skill keeps distinct numeric, fraction, and expanded-sum choices", () => {
  withRandom([], () => {
    for (const difficulty of DIFFICULTY_OPTIONS) {
      for (const skill of difficulty.skills) {
        for (let sample = 0; sample < 128; sample += 1) {
          const problem = generateMathProblemForSkillId(
            difficulty.value,
            skill.id,
          );
          assert.equal(problem.choices.length, 4, skill.id);
          assert.equal(
            new Set(problem.choices.map(observableValue)).size,
            4,
            `${skill.id}: ${problem.choices.join(", ")}`,
          );
          assert.ok(problem.choices.includes(problem.correctAnswer), skill.id);
        }
      }
    }
  });
});


test("each proper-fraction question has four unambiguous fraction choices", () => {
  function check(n: number, d: number, choices: string[]) {
    assert.equal(choices.length, 4);
    let equivalent = 0;
    const values = new Set<number>();
    for (const choice of choices) {
      assert.match(choice, /^\d+\/\d+$/);
      const [top, bottom] = choice.split("/").map(Number);
      assert.ok(bottom > 1, `${n}/${d} offered ${choice}`);
      if (top * d === bottom * n) equivalent += 1;
      values.add(top / bottom);
    }
    assert.equal(values.size, 4);
    assert.equal(equivalent, 1);
  }

  const denominators = [2, 3, 4, 6, 8];
  for (const d of denominators) {
    for (let n = 1; n < d; n += 1) {
      for (let factor = 2; factor <= 4; factor += 1) {
        const problem = withRandom([
          chooseInteger(denominators.indexOf(d), 0, 4),
          chooseInteger(n, 1, d - 1),
          chooseInteger(factor, 2, 4),
        ], GRADE3_GENERATORS.g3EquivalentFractions);
        check(n, d, uniqueChoices(problem.correctAnswer, problem.wrongAnswers));
      }
    }
  }

  for (let n = 1; n <= 5; n += 1) {
    for (let d = n + 2; d <= 10; d += 1) {
      for (let factor = 2; factor <= 5; factor += 1) {
        const problem = withRandom([
          chooseInteger(n, 1, 5),
          chooseInteger(d, n + 2, 10),
          chooseInteger(factor, 2, 5),
        ], GRADE4_GENERATORS.g4EquivalentFractions);
        check(n, d, uniqueChoices(problem.correctAnswer, problem.wrongAnswers));
      }
    }
  }
});

test("decimal bottles always have a positive amount left with exact hundredths", () => {
  for (let initial = 125; initial <= 975; initial += 1) {
    for (const operation of [0, 0.99]) {
      for (const amount of [0, 0.999999]) {
        const problem = withRandom(
          [chooseInteger(initial, 125, 975), operation, amount],
          GRADE4_GENERATORS.g4DecimalOperations,
        );
        const [first, second] = [...problem.prompt.matchAll(/(\d+)\.(\d{2})/g)]
          .map(match => Number(match[1] + match[2]));
        assert.equal(first, initial);
        assert.ok(second >= 25 && second <= 425);
        const left = first + (problem.prompt.includes("uses") ? -second : second);
        assert.ok(left > 0);
        assert.equal(Number(problem.correctAnswer.split(" ")[0].replace(".", "")), left);
      }
    }
  }
});

test("all three-score draws produce a valid fourth score and integer mean", () => {
  for (let a = 8; a <= 18; a += 1) {
    for (let b = 10; b <= 20; b += 1) {
      for (let c = 12; c <= 22; c += 1) {
        for (const mean of [0, 0.999999]) {
          const problem = withRandom([
            0, chooseInteger(a, 8, 18), chooseInteger(b, 10, 20),
            chooseInteger(c, 12, 22), mean,
          ], GRADE5_GENERATORS.g5DataStatistics);
          const table = problem.richDisplay?.[0];
          assert.ok(table?.type === "table");
          const scores = table.rows.map(row => Number(row[1]));
          assert.equal(scores.length, 4);
          assert.ok(scores.every(score => Number.isInteger(score) && score >= 5 && score <= 30));
          const average = scores.reduce((total, value) => total + value, 0) / 4;
          assert.ok(Number.isInteger(average) && average >= 12 && average <= 20);
          assert.equal(problem.correctAnswer, `${average} points`);
        }
      }
    }
  }
});

for (const [name, generator, firstCount, secondCount] of [
  ["add", GRADE5_GENERATORS.g5FractionAddUnlike, 5, 5],
  ["subtract", GRADE5_GENERATORS.g5FractionSubtractUnlike, 6, 6],
  ["recipe", GRADE5_EXTREME_GENERATORS.g5ExtremeFractionUnlikeMultiStep, 4, 4],
] as const) {
  test(`unlike-denominator practice always uses different denominators and consistent quantities (${name})`, () => {
    for (let a = 0; a < firstCount; a += 1) {
      for (let b = 0; b < secondCount; b += 1) {
        for (const n of [0, 0.999]) {
          const problem = withRandom([
            chooseInteger(a, 0, firstCount - 1), chooseInteger(b, 0, secondCount - 1),
            n, 1 - n - 0.0001, n,
          ], generator);
          const parts = problem.richDisplay;
          assert.ok(parts && parts[0].type === "fraction" && parts[1].type === "fraction");
          const left = parts[0], right = parts[1];
          assert.notEqual(left.denominator, right.denominator, problem.prompt);
          const first = Number(left.numerator) / Number(left.denominator);
          const second = Number(right.numerator) / Number(right.denominator);
          const oats = name === "recipe" ? Number(problem.prompt.match(/(\d+) cups? of oats/)?.[1]) : 0;
          if (name === "subtract") {
            assert.doesNotMatch(problem.prompt, /of the lantern oil/);
            assert.equal((problem.prompt.match(/cup of oil/g) ?? []).length, 2);
          }
          const expected = oats + first + (name === "subtract" ? -second : second);
          assert.equal(observableValue(problem.correctAnswer).split("|")[1], expected.toFixed(9), problem.prompt);
          assert.doesNotMatch(problem.prompt, /2 whole cup\b/);
        }
      }
    }
  });
}

test("fractional quotients divide continuous quantities and reconstruct the original amount", () => {
  for (const divide of [GRADE4_GENERATORS.g4DivisionRemainders, GRADE5_GENERATORS.g5WholeNumberDivision]) {
    for (const initial of [0, 0.5, 0.999]) {
      for (const remainder of [0, 0.5, 0.999]) {
        const problem = withRandom([initial, initial, remainder], divide);
        assert.doesNotMatch(problem.prompt, /lanterns|crates|boxes/);
        const division = problem.prompt.replaceAll(",", "").match(/(\d+) ÷ (\d+)/);
        const answer = problem.correctAnswer.match(/^(\d+) (\d+)\/(\d+)$/);
        assert.ok(division && answer, problem.prompt);
        const [, dividend, divisor] = division.map(Number);
        const [, quotient, rest, bottom] = answer.map(Number);
        assert.equal(bottom, divisor);
        assert.ok(rest > 0 && rest < divisor);
        assert.equal(quotient * divisor + rest, dividend);
      }
    }
  }
});

test("fractional measures use the right form of each unit", () => {
  for (const [generate, unit] of [
    [GRADE4_GENERATORS.g4FractionTimesWhole, "yard"],
    [GRADE5_GENERATORS.g5FractionTimesWhole, "cup"],
    [GRADE5_EXTREME_GENERATORS.g5ExtremeFractionUnlikeMultiStep, "cup"],
    [GRADE5_EXTREME_GENERATORS.g5ExtremeFractionCombo, "crystal"],
  ] as const) {
    withRandom([], () => {
      for (let i = 0; i < 512; i += 1) {
        const problem = generate();
        const values = uniqueChoices(problem.correctAnswer, problem.wrongAnswers).map(choice => {
          const amount = Number(observableValue(choice).split("|")[1]);
          assert.ok(Number.isFinite(amount), choice);
          assert.equal(choice.split(" ").at(-1), amount > 1 ? unit + "s" : unit, choice);
          return amount;
        });
        assert.equal(new Set(values).size, 4, problem.prompt);
      }
    });
  }
});

test("all Grade 5 translation choices evaluate to different numbers", () => {
  function evaluate(choice: string) {
    const match = choice.match(/^\(?(\d+) ([+×]) \(?(\d+)\)? ([+×]) (\d+)\)?$/);
    assert.ok(match, choice);
    const [, first, left, middle, right, last] = match;
    const calculate = (x: number, operation: string, y: number) =>
      operation === "+" ? x + y : x * y;
    if (choice.endsWith(")") || (!choice.startsWith("(") && right === "×")) {
      return calculate(+first, left, calculate(+middle, right, +last));
    }
    return calculate(calculate(+first, left, +middle), right, +last);
  }

  for (let a = 4; a <= 12; a++) {
    for (let b = 3; b <= 9; b++) {
      for (let c = 10; c <= 35; c++) {
        const { correctAnswer, wrongAnswers } = withRandom(
          [chooseInteger(a, 4, 12), chooseInteger(b, 3, 9), chooseInteger(c, 10, 35)],
          GRADE5_GENERATORS.g5ExpressionTranslation,
        );
        assert.equal(evaluate(correctAnswer), (a + b) * c);
        const choices = uniqueChoices(correctAnswer, wrongAnswers);
        assert.equal(new Set(choices.map(evaluate)).size, 4, choices.join(" | "));
      }
    }
  }
});
