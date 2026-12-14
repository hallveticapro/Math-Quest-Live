import assert from "node:assert/strict";
import test from "node:test";
import { DIFFICULTY_OPTIONS } from "../../src/math/floridaBestMath";
import { generateMathProblemForSkillId } from "../../src/mathEngine";

test("visual hints use only the givens and preserve question dimensions", () => {
  const original = Math.random;
  let seed = 439;
  Math.random = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  const examples = new Set<string>();
  try {
    for (const band of DIFFICULTY_OPTIONS) {
      for (const skill of band.skills) {
        for (let sample = 0; sample < 40; sample++) {
          const problem = generateMathProblemForSkillId(band.value, skill.id);
          const items = problem.richDisplay ?? [];
          const numbers = [...problem.prompt.matchAll(/\d+/g)].map(match => Number(match[0]));
          if (skill.id === "g5_extreme_product_size_reasoning") {
            const [whole, n, d] = numbers;
            assert.equal(problem.correctAnswer, whole * n < whole * d
              ? "less than the starting number"
              : "greater than the starting number");
            assert.ok(!problem.choices.includes("always a whole number"));
          }
          const shapes = items.flatMap(item => {
            if (item.type === "rectangle") return [item.length, item.width];
            if (item.type === "prism") return [item.length, item.width, item.height];
            return [];
          });
          if (shapes.length) {
            assert.ok(shapes.every(value => Number.isInteger(value) && value > 0));
            assert.deepEqual(shapes.slice().sort(), numbers.sort(), problem.prompt);
          }
          for (const item of items) {
            examples.add(item.type);
            if (item.type === "rectangle") {
              if (item.perimeter) assert.match(problem.prompt, /perimeter/);
              else assert.match(problem.prompt, /area/);
            }
            if (item.type === "point") {
              assert.deepEqual([item.x, item.y], numbers, problem.prompt);
              assert.ok([item.x, item.y].every(n => n >= 1 && n <= 10));
            }
            if (item.type === "angle") {
              assert.deepEqual([item.total, ...item.known], numbers, problem.prompt);
              assert.ok(item.total <= 360 && item.known.reduce((a, b) => a + b, 0) < item.total);
            }
            if (item.type === "fraction") {
              const n = Number(item.numerator);
              const d = Number(item.denominator);
              assert.ok(Number.isInteger(n) && Number.isInteger(d) && n > 0 && d > 1, problem.prompt);
              assert.ok(d <= 12 || d === 100, problem.prompt);
              assert.ok(n / d <= 11 / 2, problem.prompt);
              assert.ok(problem.prompt.includes(`${n}/${d}`), problem.prompt);
            }
          }
        }
      }
    }
  } finally {
    Math.random = original;
  }
  assert.deepEqual([...examples].sort(), ["angle", "fraction", "point", "prism", "rectangle", "table"]);
});
