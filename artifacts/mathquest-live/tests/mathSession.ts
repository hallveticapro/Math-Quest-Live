import { expect, type Page } from "@playwright/test";
import { generateUniqueMathProblem } from "../src/mathEngine";

const mathSessions = new WeakMap<Page, {
  signatures: Set<string>;
  groups: Set<string>;
  domains: string[];
  answerIndex: number;
  seed: number;
}>();

export function resetMath(page: Page) {
  mathSessions.set(page, { signatures: new Set(), groups: new Set(), domains: [], answerIndex: 0, seed: 7462 });
}

export async function selectAction(page: Page, repeat = false, choice: "A" | "B" | "C" = "A") {
  if (!mathSessions.has(page)) resetMath(page);
  const session = mathSessions.get(page)!;
  const seed = session.seed++;
  let randomState = seed;
  const originalRandom = Math.random;
  Math.random = () => {
    randomState ^= randomState << 13;
    randomState ^= randomState >>> 17;
    randomState ^= randomState << 5;
    return (randomState >>> 0) / 4294967296;
  };
  let problem;
  try {
    problem = generateUniqueMathProblem("Easy", session.signatures, session.groups, undefined, session.domains);
  } finally {
    Math.random = originalRandom;
  }
  session.signatures.add(problem.signature);
  session.groups.add(problem.varietyGroup);
  session.domains = [...session.domains.filter(domain => domain !== problem.domain), problem.domain].slice(-2);
  session.answerIndex = problem.choices.indexOf(problem.correctAnswer);
  const action = page.getByTestId(`button-choice-${choice}`);
  await action.evaluate((element, seed) => {
    element.addEventListener("click", () => {
      let state = seed;
      const original = Math.random;
      Math.random = () => {
        state ^= state << 13;
        state ^= state >>> 17;
        state ^= state << 5;
        return (state >>> 0) / 4294967296;
      };
      setTimeout(() => { Math.random = original; }, 0);
    }, { capture: true, once: true });
  }, seed);
  if (repeat) await action.dblclick();
  else await action.click();
  return problem;
}

export async function solveGate(page: Page) {
  const answers = page.locator('[data-testid^="button-math-answer-"]');
  await expect(answers).toHaveCount(4);
  await answers.nth(mathSessions.get(page)!.answerIndex).click();
  await expect(answers).toHaveCount(0);
}

