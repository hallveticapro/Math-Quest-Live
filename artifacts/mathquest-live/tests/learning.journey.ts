import { expect, test, type Page } from "@playwright/test";
import { selectAction, solveGate } from "./mathSession";

async function begin(page: Page) {
  await page.goto("/");
  await page.getByTestId("button-mute").click();
  await page.getByTestId("button-quick-start").click();
  await page.getByTestId("button-quick-start-easy").click();
  await page.getByTestId("button-randomize-hero-begin").click();
  return selectAction(page);
}

test.use({ contextOptions: { reducedMotion: "reduce" }, viewport: { width: 360, height: 740 } });

test("keyboard users can open a hint, return to the answers and finish the same challenge", async ({ page }) => {
  const problem = await begin(page);
  const heading = page.getByRole("heading", { name: "Math Challenge", exact: true });
  await expect(heading).toBeFocused();
  for (const width of [320, 360, 390, 768]) {
    await page.setViewportSize({ width, height: 740 });
    const bounds = await page.locator(".challenge-tools").boundingBox();
    expect(bounds?.height, `math controls at ${width}px`).toBeLessThan(54);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
  }
  await page.setViewportSize({ width: 360, height: 740 });
  const hint = page.getByTestId("button-hint");
  const diagram = page.getByRole("img", { name: "Each square is one square unit." });
  await expect(diagram).toHaveCount(0);
  await hint.focus();
  await page.keyboard.press("Enter");
  await expect(hint).toBeFocused({ timeout: 1500 });
  await expect(hint).toHaveAttribute("aria-expanded", "true");
  await expect(page.getByRole("status").filter({ hasText: problem.hint })).toBeInViewport({ ratio: 0.9 });
  await expect(diagram).toHaveCount(2);
  const captions = problem.richDisplay?.flatMap(item =>
    item.type === "rectangle" ? [`${item.length} by ${item.width}`] : []) ?? [];
  expect(captions.length).toBe(2);
  await expect(page.getByRole("figure")).toContainText(captions);
  await page.keyboard.press("Space");
  await expect(hint).toHaveAttribute("aria-expanded", "false");
  await expect(diagram).toHaveCount(0);
  await page.keyboard.press("Shift+Tab");
  await expect(page.getByTestId("button-math-answer-3")).toBeFocused();
  for (const [index, answer] of problem.choices.entries()) {
    await expect(page.getByTestId(`button-math-answer-${index}`)).toHaveAccessibleName(`${"ABCD"[index]} ${answer}`);
  }
  await solveGate(page);
  await expect(page.getByText("Chapter 2", { exact: true })).toBeVisible();
  await expect(page.getByRole("progressbar")).toHaveAttribute("aria-valuenow", "1");
});

test("repeating a missed answer cannot consume a second try or advance the quest", async ({ page }) => {
  const problem = await begin(page);
  const wrong = problem.choices.flatMap((answer, i) =>
    answer === problem.correctAnswer ? [] : [page.getByTestId(`button-math-answer-${i}`)]);
  await wrong[0].focus();
  await page.keyboard.press("Enter");
  await expect(wrong[0]).toHaveAttribute("aria-disabled", "true");
  await expect(wrong[0]).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page.getByText("Try another answer")).toBeVisible();
  await expect(page.getByRole("status").filter({ hasText: problem.hint })).toBeInViewport({ ratio: 0.9 });
  await wrong[1].click();
  await expect(page.getByText("Support Hint", { exact: true })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Math Challenge" })).toBeFocused();
  await expect(page.locator(".math-option[aria-disabled=true]")).toHaveCount(0);
  await expect(page.getByRole("progressbar")).toHaveAttribute("aria-valuenow", "0");
});

test("math narration speaks the question and choices without exposing the key, then stops on navigation", async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(window, "SpeechSynthesisUtterance", {
      value: class { constructor(public text: string) {} },
    });
    Object.defineProperty(window, "speechSynthesis", { value: {
      getVoices: () => [],
      speak: (utterance: SpeechSynthesisUtterance) => { document.body.dataset.spoken = utterance.text; },
      cancel: () => { document.body.dataset.stopped = "true"; },
    } });
  });
  const problem = await begin(page);
  const read = page.getByRole("button", { name: "Read Math", exact: true });
  await expect(read).toBeVisible({ timeout: 1500 });
  await read.click();
  const spoken = await page.locator("body").getAttribute("data-spoken");
  expect(spoken).toContain(problem.prompt);
  for (const [index, answer] of problem.choices.entries()) {
    expect(spoken).toContain(`Choice ${"ABCD"[index]}, ${answer}`);
  }
  expect(spoken).not.toMatch(/correct|solution|answer key/i);
  await expect(page.getByRole("button", { name: "Stop Reading" })).toHaveAttribute("aria-pressed", "true");
  await solveGate(page);
  await expect(page.locator("body")).toHaveAttribute("data-stopped", "true");
});
