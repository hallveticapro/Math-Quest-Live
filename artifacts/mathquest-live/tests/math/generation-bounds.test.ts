import assert from "node:assert/strict";
import test from "node:test";
import { FL_BEST_MATH_BANDS } from "../../src/math/floridaBestMath";
import {
  answerValueKey,
  randIntExcept,
  uniqueChoices,
  type ProblemGenerator,
} from "../../src/math/engineCore";
import { GRADE3_GENERATORS } from "../../src/math/generators/grade3";
import { GRADE4_GENERATORS } from "../../src/math/generators/grade4";
import { GRADE5_GENERATORS } from "../../src/math/generators/grade5";
import { GRADE5_EXTREME_GENERATORS } from "../../src/math/generators/grade5Extreme";

const generators: Record<string, ProblemGenerator> = {
  ...GRADE3_GENERATORS,
  ...GRADE4_GENERATORS,
  ...GRADE5_GENERATORS,
  ...GRADE5_EXTREME_GENERATORS,
};

for (const sequence of [
  [0],
  [0.5],
  [0.999999999],
  [0, 0.999999999],
  [0.25, 0.75],
  [0.0001, 0.9999, 0],
  [0, 0.9999, 0.9999, 0.9999, 0],
]) {
  test(`every registered skill returns a playable problem with repeating RNG ${sequence.join(", ")}`, () => {
    const originalRandom = Math.random;
    const failures: string[] = [];
    try {
      for (const band of Object.values(FL_BEST_MATH_BANDS)) {
        for (const skill of band.skills) {
          let draws = 0;
          Math.random = () => {
            assert.ok(draws < 1024, `${skill.id} exceeded the RNG draw budget`);
            return sequence[draws++ % sequence.length];
          };
          try {
            const problem = generators[skill.generator]();
            const choices = uniqueChoices(
              problem.correctAnswer,
              problem.wrongAnswers,
            );
            assert.ok(problem.prompt.trim(), skill.id);
            assert.ok(
              problem.hint.trim() && problem.secondHint.trim(),
              skill.id,
            );
            assert.equal(choices.length, 4, skill.id);
            assert.equal(
              new Set(choices.map(answerValueKey)).size,
              4,
              skill.id,
            );
            assert.equal(
              choices.filter(
                (value) =>
                  answerValueKey(value) ===
                  answerValueKey(problem.correctAnswer),
              ).length,
              1,
              skill.id,
            );
          } catch (error) {
            failures.push(`${skill.generator}: ${String(error)}`);
          }
        }
      }
    } finally {
      Math.random = originalRandom;
    }
    assert.deepEqual(failures, []);
  });
}

test("same-perimeter questions always compare rectangles with different areas", () => {
  const originalRandom = Math.random;
  try {
    for (let length = 6; length <= 16; length += 1) {
      for (let width = 4; width <= 12; width += 1) {
        for (let candidate = 0; candidate < 14; candidate += 1) {
          const draws = [
            (length - 6 + 0.25) / 11,
            (width - 4 + 0.25) / 9,
            (candidate + 0.25) / 14,
          ];
          let position = 0;
          Math.random = () => draws[Math.min(position++, draws.length - 1)];
          const problem = GRADE4_GENERATORS.g4SamePerimeterArea();
          const dimensions = [
            ...problem.prompt.matchAll(/Rectangle [AB] is (\d+) by (\d+)/g),
          ];
          assert.equal(dimensions.length, 2, problem.prompt);
          const [a, b] = dimensions.map((match) => [
            Number(match[1]),
            Number(match[2]),
          ]);
          assert.deepEqual(a, [length, width]);
          assert.ok(
            [...a, ...b].every((value) => Number.isInteger(value) && value > 0),
          );
          assert.equal(a[0] + a[1], b[0] + b[1]);
          const areaA = a[0] * a[1];
          const areaB = b[0] * b[1];
          assert.notEqual(areaA, areaB, problem.prompt);
          assert.equal(
            problem.correctAnswer,
            areaA > areaB ? "Rectangle A" : "Rectangle B",
          );
        }
      }
    }
  } finally {
    Math.random = originalRandom;
  }
});

test("excluded integer ranges cover exactly the remaining numbers", () => {
  const originalRandom = Math.random;
  try {
    for (const [min, max, excluded] of [
      [1, 9, [2, 5, 9]],
      [4, 16, [2, 4, 13, 13, 16, 18]],
      [10_000, 999_999, [10_000, 534_321, 999_999]],
      [1, 3, [1.5, 2]],
    ] as const) {
      const removed: number[] = [...new Set(excluded)].filter(
        (value) => Number.isInteger(value) && value >= min && value <= max,
      );
      const available = max - min + 1 - removed.length;
      const ranks =
        available > 100
          ? [0, 1, (available / 2) | 0, available - 2, available - 1]
          : Array.from({ length: available }, (_, i) => i);
      for (const rank of ranks) {
        Math.random = () => (rank + 0.25) / available;
        const picked = randIntExcept(min, max, excluded);
        assert.ok(picked >= min && picked <= max);
        assert.ok(!removed.includes(picked));
        assert.equal(
          picked - min - removed.filter((value) => value < picked).length,
          rank,
        );
      }
    }
    assert.throws(() => randIntExcept(1, 2, [1, 2]), RangeError);
  } finally {
    Math.random = originalRandom;
  }
});
