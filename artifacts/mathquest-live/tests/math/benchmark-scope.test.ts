import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import {
  FL_BEST_MATH_BANDS,
  type DifficultyKey,
} from "../../src/math/floridaBestMath";
import { generateMathProblemForSkillId } from "../../src/mathEngine";

const gradeReferences = new Map(
  ([3, 4, 5] as const).map((grade) => {
    const ordinal = { 3: "3RD", 4: "4TH", 5: "5TH" }[grade];
    const document = readFileSync(
      new URL(
        `../../../../references/${ordinal}_GRADE_BEST_STANDARDS_REFERENCE.md`,
        import.meta.url,
      ),
      "utf8",
    );
    return [
      grade,
      {
        benchmarks: new Set(
          [...document.matchAll(/^\|\s*(MA\.\d\.\w+\.\d\.\d)\s*\|/gm)].map(
            (match) => match[1],
          ),
        ),
        skills: new Map(
          [
            ...document.matchAll(
              /^\|\s*`([^`]+)`\s*\|\s*`[^`]+`\s*\|\s*(MA\.\d\.\w+\.\d\.\d)\s*\|/gm,
            ),
          ].map((match) => [match[1], match[2]]),
        ),
      },
    ];
  }),
);

function withRandom<T>(draws: readonly number[], action: () => T): T {
  const original = Math.random;
  let position = 0;
  let seed = 1729;
  Math.random = () => {
    if (position < draws.length) return draws[position++];
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  try {
    return action();
  } finally {
    Math.random = original;
  }
}

function integerDraw(value: number, min: number, max: number): number {
  return (value - min + 0.5) / (max - min + 1);
}

function expandedThousandths(expression: string): number {
  return expression.split(/\s*\+\s*/).reduce((sum, term) => {
    const match = term.match(/^(\d+)(?:\/(10|100|1000))?$/);
    assert.ok(match, `Expected a place-value sum, received ${expression}`);
    return sum + Number(match[1]) * (1000 / Number(match[2] ?? 1));
  }, 0);
}

test("every difficulty uses its documented grade and benchmark mappings, including Grade 5 Extreme", () => {
  const grades = { easy: 3, medium: 4, hard: 5, extreme: 5 } as const;
  for (const difficulty of Object.keys(grades) as DifficultyKey[]) {
    const grade = grades[difficulty];
    const reference = gradeReferences.get(grade)!;
    assert.ok(reference.benchmarks.size > 0);
    assert.ok(reference.skills.size > 0);
    const band = FL_BEST_MATH_BANDS[difficulty];
    assert.equal(band.gradeBand, grade, difficulty);
    assert.ok(band.skills.length > 0);
    for (const skill of band.skills) {
      assert.ok(
        reference.benchmarks.has(skill.benchmark),
        `${skill.id} uses an undocumented Grade ${grade} benchmark`,
      );
      const documentedBenchmark = reference.skills.get(skill.id);
      if (documentedBenchmark)
        assert.equal(skill.benchmark, documentedBenchmark, skill.id);
      const problem = withRandom([], () =>
        generateMathProblemForSkillId(difficulty, skill.id),
      );
      assert.equal(problem.gradeBand, grade, skill.id);
      assert.ok(reference.benchmarks.has(problem.benchmark), skill.id);
      if (documentedBenchmark)
        assert.equal(problem.benchmark, documentedBenchmark, skill.id);
      assert.equal(problem.standardsSystem, "Florida B.E.S.T. Mathematics");
    }
  }
});

test("Grade 4 rounding stays at or below 10,000 and handles values around every half-place boundary", () => {
  for (const [index, place] of [10, 100, 1000].entries()) {
    const values = new Set([100, 9999, 10000]);
    for (let boundary = place / 2; boundary < 10000; boundary += place) {
      if (boundary < 100) continue;
      for (const delta of [-1, 0, 1]) values.add(boundary + delta);
    }
    for (const value of values) {
      const problem = withRandom(
        [integerDraw(value, 100, 10000), integerDraw(index, 0, 2)],
        () => generateMathProblemForSkillId("medium", "g4_rounding"),
      );
      const prompt = problem.prompt.replaceAll(",", "");
      const operands = prompt.match(/Round (\d+) to the nearest (\d+)/);
      assert.ok(operands, problem.prompt);
      assert.equal(Number(operands[1]), value);
      assert.equal(Number(operands[2]), place);
      const lower = value - (value % place);
      const expected = lower + (value % place >= place / 2 ? place : 0);
      assert.equal(
        Number(problem.correctAnswer.replaceAll(",", "")),
        expected,
        problem.prompt,
      );
      for (const choice of problem.choices) {
        const amount = Number(choice.replaceAll(",", ""));
        assert.ok(
          Number.isInteger(amount) && amount >= 0 && amount <= 10000 && amount % place === 0,
          choice,
        );
      }
    }
  }
});

for (const {
  difficulty,
  skill,
  divisorBounds,
  quotientBounds,
  maxDividend,
} of [
  {
    difficulty: "medium",
    skill: "g4_division_remainders",
    divisorBounds: [4, 9],
    quotientBounds: [12, 45],
    maxDividend: 9999,
  },
  {
    difficulty: "hard",
    skill: "g5_whole_number_division",
    divisorBounds: [12, 24],
    quotientBounds: [110, 420],
    maxDividend: 99999,
  },
] as const) {
  test(`${difficulty} fractional remainders represent the leftover part of each equal share`, () => {
    for (const divisor of [
      divisorBounds[0],
      Math.floor((divisorBounds[0] + divisorBounds[1]) / 2),
      divisorBounds[1],
    ]) {
      for (const quotient of quotientBounds) {
        for (const remainder of new Set([
          1,
          Math.floor(divisor / 2),
          divisor - 1,
        ])) {
          const problem = withRandom(
            [
              integerDraw(divisor, divisorBounds[0], divisorBounds[1]),
              integerDraw(quotient, quotientBounds[0], quotientBounds[1]),
              integerDraw(remainder, 1, divisor - 1),
            ],
            () => generateMathProblemForSkillId(difficulty, skill),
          );
          const division = problem.prompt
            .replaceAll(",", "")
            .match(/(\d+) ÷ (\d+)/);
          assert.ok(division, problem.prompt);
          const dividend = Number(division[1]);
          assert.ok(dividend <= maxDividend);
          assert.equal(Number(division[2]), divisor);
          assert.equal(dividend, quotient * divisor + remainder);
          const mixed = problem.correctAnswer.match(/^(\d+) (\d+)\/(\d+)$/);
          assert.ok(mixed, problem.correctAnswer);
          const [whole, numerator, denominator] = mixed.slice(1).map(Number);
          assert.equal(denominator, divisor);
          assert.ok(numerator > 0 && numerator < denominator);
          assert.equal(whole * divisor + numerator, dividend);
          assert.equal(
            problem.choices.filter((choice) => {
              const parts = choice.match(/^(\d+)(?: (\d+)\/(\d+))?$/);
              return (
                parts &&
                Number(parts[1]) * divisor +
                  (Number(parts[2] ?? 0) * divisor) / Number(parts[3] ?? 1) ===
                  dividend
              );
            }).length,
            1,
            problem.choices.join(", "),
          );
        }
      }
    }
  });
}

test("Grade 5 decimal decomposition preserves each digit's value through thousandths", () => {
  for (const wholeDraw of [0, 0.5, 0.999999]) {
    for (const tenthsDraw of [0, 0.5, 0.999999]) {
      for (const hundredthsDraw of [0, 0.999999]) {
        for (const thousandthsDraw of [0, 0.999999]) {
          const problem = withRandom(
            [wholeDraw, tenthsDraw, hundredthsDraw, thousandthsDraw],
            () =>
              generateMathProblemForSkillId("hard", "g5_decimal_place_value"),
          );
          const decimal = problem.prompt.match(/\b(\d+)\.(\d)(\d)(\d)\b/);
          assert.ok(decimal, problem.prompt);
          const [, whole, tenths, hundredths, thousandths] = decimal;
          const expected =
            Number(whole) * 1000 +
            Number(tenths) * 100 +
            Number(hundredths) * 10 +
            Number(thousandths);
          assert.equal(expandedThousandths(problem.correctAnswer), expected);
          const fractions = [
            ...problem.correctAnswer.matchAll(/(\d+)\/(10|100|1000)\b/g),
          ];
          assert.equal(fractions.length, 3);
          assert.deepEqual(
            new Map(
              fractions.map((match) => [Number(match[2]), Number(match[1])]),
            ),
            new Map([
              [10, Number(tenths)],
              [100, Number(hundredths)],
              [1000, Number(thousandths)],
            ]),
          );
          assert.equal(
            problem.choices.filter(
              (choice) => expandedThousandths(choice) === expected,
            ).length,
            1,
          );
        }
      }
    }
  }
});

test("Grade 5 coordinate contexts distinguish east/north position from height over time", () => {
  for (const xDraw of [0, 0.5, 0.999999]) {
    for (const yDraw of [0, 0.5, 0.999999]) {
      const point = withRandom([xDraw, yDraw], () =>
        generateMathProblemForSkillId("hard", "g5_coordinate_point"),
      );
      const location = point.prompt.match(
        /(\d+) spaces east and (\d+) spaces north/,
      );
      assert.ok(location, point.prompt);
      const [x, y] = location.slice(1).map(Number);
      assert.ok(x > 0 && y > 0);
      assert.equal(point.correctAnswer, `(${x}, ${y})`);
      assert.ok(point.choices.includes(`(${y}, ${x})`));
      const growth = withRandom([xDraw, yDraw], () =>
        generateMathProblemForSkillId(
          "extreme",
          "g5_extreme_coordinate_reasoning",
        ),
      );
      const coordinates = growth.prompt.match(/\((\d+), (\d+)\)/);
      assert.ok(coordinates, growth.prompt);
      const [week, height] = coordinates.slice(1).map(Number);
      assert.ok(week > 0 && height > 0);
      assert.match(growth.prompt, /x is weeks and y is height in inches/);
      assert.equal(growth.correctAnswer, `${height} inches tall`);
      assert.ok(growth.choices.includes(`${height} weeks`));
      assert.ok(growth.choices.includes(`${week} inches tall`));
    }
  }
});

test("whole-number comparison offers only the two given quantities as numeric choices", () => {
  for (const [difficulty, skill, min, max] of [
    ["easy", "g3_whole_number_compare", 1000, 9999],
    ["medium", "g4_whole_number_compare", 10000, 999999],
  ] as const) {
    for (const direction of [0, 0.9]) {
      const problem = withRandom([0, 0.99999999, direction], () =>
        generateMathProblemForSkillId(difficulty, skill),
      );
      const answers = problem.choices
        .map(choice => Number(choice.replaceAll(",", "")))
        .filter(Number.isFinite)
        .sort((a, b) => a - b);
      assert.deepEqual(answers, [min, max]);
      assert.equal(Number(problem.correctAnswer.replaceAll(",", "")), direction ? min : max);
    }
  }
});

test("grade four supporting whole-number practice stays separate from verified decimal practice", () => {
  const whole = generateMathProblemForSkillId("medium", "g4_multi_digit_add_subtract");
  const decimal = generateMathProblemForSkillId("medium", "g4_decimal_operations");
  assert.equal(whole.verificationStatus, "possible_mismatch_with_current_app_usage");
  assert.equal(decimal.verificationStatus, "verified_from_provided_source");
});
