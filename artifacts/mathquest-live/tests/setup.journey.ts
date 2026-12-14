import { expect, test, type Page } from "@playwright/test";

async function begin(page: Page) {
  await page.goto("/");
  await page.getByTestId("button-mute").click();
  await page.getByTestId("button-begin-quest").click();
  await page.getByTestId("button-setup-next").click();
}

test("each setup question takes one tab stop and accepts arrows, Space and Enter", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await begin(page);
  for (const step of ["name", "pronouns", "ancestry", "class", "difficulty", "length", "world", "colors"]) {
    const group = page.getByRole("radiogroup");
    await expect(group).toBeVisible({ timeout: 2000 });
    const options = group.getByRole("radio");
    const title = page.locator("h1");
    await expect(title).toBeFocused();
    await expect(group).toHaveAccessibleName(await title.innerText());
    await page.keyboard.press("Tab");
    const index = step === "length" ? 1 : 0;
    await expect(options.nth(index)).toBeFocused();
    if (step === "name") await page.keyboard.press("Enter");
    else await page.keyboard.press("Space");
    await expect(options.nth(index)).toBeChecked();
    if (step === "world") {
      await page.keyboard.press("ArrowLeft");
      await expect(options.last()).toBeFocused();
      const selected = await options.last().boundingBox();
      const footer = await page.locator("footer").boundingBox();
      expect(selected!.y + selected!.height).toBeLessThanOrEqual(footer!.y);
      await page.keyboard.press("Home");
      await expect(options.first()).toBeChecked();
      await page.keyboard.press("End");
      await expect(options.last()).toBeChecked();
      await page.keyboard.press("ArrowRight");
      await expect(options.first()).toBeChecked();
    }
    await page.keyboard.press("ArrowRight");
    const next = options.nth(index + 1);
    await expect(next).toBeChecked();
    await expect(next).toBeFocused();
    await expect(next).toBeInViewport({ ratio: 0.96 });
    await expect(group.getByRole("radio", { checked: true })).toHaveCount(1);
    await page.keyboard.press("Tab");
    await expect(page.getByTestId("button-setup-back")).toBeFocused();
    await page.keyboard.press("Tab");
    await expect(page.getByTestId("button-setup-next")).toBeFocused();
    if (step !== "colors") await page.keyboard.press("Enter");
  }
  await expect(page.locator(".hero-check")).toContainText("Kael");
  await expect(page.locator(".hero-check")).toContainText("Winter Lights");
  await page.keyboard.press("Enter");
  await expect(page.getByRole("heading", { name: "The Last Blue Ribbon" })).toBeVisible();
  await expect(page.getByRole("progressbar")).toHaveAttribute("aria-valuemax", "16");
});

test("leaving the color preview asks first and cancels its prepared opening", async ({ page }) => {
  await begin(page);
  for (const step of ["name", "pronouns", "ancestry", "class", "difficulty", "quest-length"]) {
    await page.locator(`[data-testid^="button-${step}-"]`).first().click();
    await page.getByTestId("button-setup-next").click();
  }
  await page.route("**/api/game/start", () => {});
  const started = page.waitForRequest("**/api/game/start");
  await page.getByTestId("button-genre-christmas-express").click();
  await page.getByTestId("button-setup-next").click();
  const request = await started;
  const exit = page.getByRole("button", { name: "Exit setup", exact: true });
  await expect(exit).toBeVisible({ timeout: 2000 });
  const colors = page.locator('[data-testid^="button-color-scheme-"]');
  await colors.nth(2).click();
  for (const width of [1280, 390, 320]) {
    await page.setViewportSize({ width, height: 740 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
    await exit.click();
    await expect(page.getByRole("dialog")).toHaveAccessibleName("Leave setup?");
    await page.keyboard.press("Escape");
    await expect(exit).toBeFocused();
    await expect(colors.nth(2)).toBeChecked();
    await expect(page.locator(".hero-check")).toContainText("Christmas Express");
  }
  const cancelled = page.waitForEvent("requestfailed", event => event === request);
  await exit.click();
  await page.getByTestId("button-exit-confirm").click();
  await cancelled;
  await expect(page.getByTestId("button-begin-quest")).toBeVisible();
  await page.getByTestId("button-begin-quest").click();
  await page.getByTestId("button-setup-next").click();
  await expect(page.getByTestId("button-setup-next")).toBeDisabled();
});
