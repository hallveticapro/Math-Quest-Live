import { expect, test } from "@playwright/test";
import { selectAction, solveGate } from "./mathSession";

const adventures = [
  {
    title: "Winter Lights",
    slug: "winter-lights",
    opening: "The Last Blue Ribbon",
    ending: "A Song the Sky Can See",
    badge: "Aurora Conductor",
    result: "A low hum grows",
    viewport: { width: 390, height: 844 },
  },
  {
    title: "Christmas Express",
    slug: "christmas-express",
    opening: "The Robin in the Green Cap",
    ending: "The Brightest Stop of All",
    badge: "Christmas Star Keeper",
    result: "With each verse",
    viewport: { width: 1280, height: 800 },
  },
];

for (const quest of adventures) {
  test(`${quest.title} plays through the local API, responds to choices and survives replay`, async ({ page }) => {
    await page.clock.setFixedTime(new Date("2026-12-12T12:00:00Z"));
    await page.setViewportSize(quest.viewport);
    const failures: string[] = [];
    const worlds: string[] = [];
    const pages: { title: string; text: string; action: string; image: string }[] = [];
    page.on("pageerror", error => failures.push(error.message));
    page.on("console", message => {
      if (message.type() === "error") failures.push(message.text());
    });
    page.on("response", response => {
      if (!response.ok() && response.status() !== 304) failures.push(`${response.status()} ${response.url()}`);
    });
    page.on("request", request => {
      if (request.url().endsWith("/api/game/start")) worlds.push(request.postDataJSON().adventureSeed);
    });
    await page.goto("/");
    await page.getByTestId("button-mute").click();
    const shortcut = page.getByTestId("button-winter-stories");
    await shortcut.click();
    await expect(page.getByTestId("button-quick-world-winter-lights")).toHaveAttribute("aria-pressed", "true");
    await page.keyboard.press("Escape");
    await expect(shortcut).toBeFocused();
    await page.getByTestId("button-quick-start").click();
    const dialog = page.getByRole("dialog");
    await expect(dialog.getByRole("button", { name: "Surprise Me!" })).toHaveAttribute("aria-pressed", "true");
    await dialog.getByRole("button", { name: quest.title }).click();
    await page.getByTestId("button-quick-start-easy").click();
    await page.getByTestId("button-quick-start-length-quick").click();
    await page.getByTestId("button-randomize-hero-begin").click();
    await expect(page.getByRole("heading", { name: quest.opening })).toBeVisible();

    const frames = new Set<string>();
    const actions = ["A", "B", "C", "A", "C", "B", "A", "C"] as const;
    for (const [index, choice] of actions.entries()) {
      await expect(page.getByText(`Chapter ${index + 1}`, { exact: true })).toBeVisible();
      await expect(page.getByRole("progressbar")).toHaveAttribute("aria-valuenow", String(index));
      const art = page.getByRole("button", { name: "View full illustration" });
      const image = art.locator("img");
      await expect(image).toHaveAttribute("src", new RegExp(`/images/worlds/${quest.slug}`));
      await expect(image).toHaveAttribute("alt", /\w{4,}/);
      await image.evaluate((node: HTMLImageElement) => node.decode());
      const source = await image.getAttribute("src");
      if (!source) throw new Error("The chapter illustration is missing");
      frames.add(source);
      pages.push({
        title: await page.locator("h1").innerText(),
        text: await page.locator(".quest-prose").innerText(),
        action: await page.getByTestId(`button-choice-${choice}`).locator("span").last().innerText(),
        image: source,
      });
      if (index === 0) {
        await art.click();
        await expect(dialog).toHaveAccessibleName("Story illustration");
        await expect(dialog.locator("img")).toHaveAttribute("src", source);
        await page.keyboard.press("Escape");
        await expect(art).toBeFocused();
      }
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(quest.viewport.width);
      await selectAction(page, false, choice);
      await solveGate(page);
    }
    expect(frames.size).toBe(8);
    await expect(page.getByRole("heading", { name: quest.ending })).toBeVisible();
    await expect(page.getByText(quest.result, { exact: false })).toBeVisible();
    await expect(page.getByText(quest.badge, { exact: false })).toBeVisible();
    await expect(page.getByText("8 / 8 challenges solved")).toBeVisible();
    await expect(page.locator(".ending-header img")).toHaveAttribute("src", `/images/worlds/${quest.slug}-badge.webp`);
    await expect(page.locator(".scene-image img")).toHaveAttribute("src", `/images/worlds/${quest.slug}-ending.webp`);
    if (quest.viewport.width < 480) {
      for (const width of [320, 360, 390, 768]) {
        await page.setViewportSize({ width, height: 740 });
        const controls = page.locator("header").getByRole("button");
        const article = await page.getByRole("article").boundingBox();
        await expect(controls).toHaveCount(2);
        for (const control of await controls.all()) {
          await expect(control).toBeInViewport({ ratio: 1 });
          const box = await control.boundingBox();
          expect(box!.width).toBeGreaterThanOrEqual(44);
          expect(box!.height).toBeGreaterThanOrEqual(44);
          expect(box!.y + box!.height).toBeLessThanOrEqual(article!.y);
        }
        expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
      }
      await page.setViewportSize({ width: 320, height: 640 });
      for (const id of ["button-quest-settings", "button-app-info"]) {
        await page.getByTestId(id).click();
        await expect(dialog).toBeVisible();
        await page.keyboard.press("Escape");
        await expect(page.getByTestId(id)).toBeFocused();
      }
      await page.getByTestId("button-new-hero").scrollIntoViewIfNeeded();
      await expect(page.getByTestId("button-new-hero")).toBeInViewport({ ratio: 1 });
      await expect(page.getByTestId("button-play-again")).toBeInViewport({ ratio: 1 });
    }
    await page.setViewportSize(quest.viewport);
    const book = page.getByRole("button", { name: "My Storybook" });
    await book.click();
    await expect(dialog).toHaveAccessibleName(/storybook/i);
    await expect(dialog.getByRole("button", { name: "Previous" })).toBeDisabled();
    for (const [index, original] of pages.entries()) {
      await expect(dialog.getByRole("heading", { name: original.title, exact: true })).toBeVisible();
      await expect(dialog.locator(".quest-prose")).toHaveText(original.text, { useInnerText: true });
      await expect(dialog.getByText(original.action, { exact: true })).toBeVisible();
      await expect(dialog.locator(".scene-image img")).toHaveAttribute("src", original.image);
      await expect(dialog.getByText(`Page ${index + 1} of 9`)).toBeVisible();
      if (index % 2) await page.keyboard.press("ArrowRight");
      else await dialog.getByRole("button", { name: "Next" }).click();
    }
    await expect(dialog.getByRole("heading", { name: quest.ending })).toBeVisible();
    await expect(dialog.getByText("Page 9 of 9")).toBeVisible();
    await expect(dialog.locator(".scene-image img")).toHaveAttribute("src", `/images/worlds/${quest.slug}-epilogue.webp`);
    await dialog.getByRole("button", { name: "View full illustration" }).click();
    await expect(page.getByRole("dialog", { name: "Story illustration" })).toBeVisible();
    await page.keyboard.press("ArrowLeft");
    await page.keyboard.press("Escape");
    await expect(dialog.getByRole("button", { name: "View full illustration" })).toBeFocused();
    await expect(dialog.getByText("Page 9 of 9")).toBeVisible();
    await page.keyboard.press("ArrowLeft");
    await expect(dialog.getByText("Page 8 of 9")).toBeVisible();
    await expect(dialog.getByRole("region", { name: "Story page" })).toBeFocused();
    await page.keyboard.press("ArrowLeft");
    await expect(dialog.getByText("Page 7 of 9")).toBeVisible();
    await page.keyboard.press("End");
    await dialog.getByRole("button", { name: "Done" }).click();
    await expect(book).toBeFocused();
    await page.setViewportSize({ width: 320, height: 640 });
    await book.click();
    await expect(dialog.getByText("Page 1 of 9")).toBeVisible();
    for (const name of ["Previous", "Next", "Close"]) {
      await expect(dialog.getByRole("button", { name, exact: true })).toBeInViewport({ ratio: 1 });
    }
    expect(await dialog.evaluate(node => node.scrollWidth)).toBeLessThanOrEqual(320);
    await page.keyboard.press("Escape");
    await expect(book).toBeFocused();
    await page.setViewportSize(quest.viewport);
    await page.getByTestId("button-play-again").click();
    await expect(page.getByRole("heading", { name: quest.opening })).toBeVisible();
    await expect(page.getByRole("progressbar")).toHaveAttribute("aria-valuenow", "0");
    expect(worlds).toEqual([quest.title, quest.title]);
    expect(failures).toEqual([]);
  });
}

test("the winter shortcut is seasonal and teachers can still choose a winter story in summer", async ({ page }) => {
  await page.clock.setFixedTime(new Date("2026-07-15T12:00:00Z"));
  await page.goto("/");
  await expect(page.getByTestId("button-winter-stories")).toHaveCount(0);
  await page.getByTestId("button-begin-quest").click();
  await page.getByTestId("button-setup-next").click();
  for (const step of ["name", "pronouns", "ancestry", "class", "difficulty", "quest-length"]) {
    await page.locator(`[data-testid^="button-${step}-"]`).first().click();
    await page.getByTestId("button-setup-next").click();
  }
  await expect(page.getByTestId("button-genre-christmas-express")).toBeVisible();
  await page.getByTestId("button-genre-winter-lights").click();
  await page.getByTestId("button-setup-next").click();
  await expect(page.getByText(/Winter Lights ·/)).toBeVisible();
  await page.getByTestId("button-setup-next").click();
  await expect(page.getByRole("heading", { name: "The Last Blue Ribbon" })).toBeVisible();
});

test("a disconnection after the opening still leads to the Christmas badge", async ({ page, context }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await page.getByTestId("button-mute").click();
  await page.getByTestId("button-quick-start").click();
  await page.getByRole("button", { name: "Christmas Express", exact: true }).click();
  await page.getByTestId("button-quick-start-easy").click();
  await page.getByTestId("button-quick-start-length-quick").click();
  await page.getByTestId("button-randomize-hero-begin").click();
  await expect(page.getByRole("heading", { name: "The Robin in the Green Cap" })).toBeVisible();

  const attempts: string[] = [];
  page.on("request", request => {
    if (request.url().includes("/api/game/")) attempts.push(new URL(request.url()).pathname);
  });
  await context.setOffline(true);
  for (let i = 0; i < 8; i++) {
    await selectAction(page, false, "C");
    await solveGate(page);
    if (i === 0) await expect(page.locator(".quest-prose")).toContainText("A star-shaped patch of glitter");
  }
  await expect(page.getByText("8 / 8 challenges solved")).toBeVisible();
  await expect(page.getByText(/earned the Christmas Star Keeper badge/)).toBeVisible();
  await expect(page.locator(".ending-header svg")).toBeVisible();
  expect(attempts).toEqual(["/api/game/prepare", "/api/game/turn"]);
});
