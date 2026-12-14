import { expect, test } from "@playwright/test";

for (const viewport of [{ width: 390, height: 844 }, { width: 1280, height: 800 }]) {
  test(`late title art leaves both start buttons in place at ${viewport.width}px`, async ({ page }) => {
    await page.setViewportSize(viewport);
    await page.emulateMedia({ reducedMotion: "reduce" });
    const delayed = Promise.withResolvers<void>();
    await page.route("**/images/wordmark*", async route => {
      await delayed.promise;
      await route.continue();
    });

    await page.goto("/", { waitUntil: "domcontentloaded" });
    const controls = [page.getByTestId("button-begin-quest"), page.getByTestId("button-quick-start")];
    await controls[0].waitFor();
    await page.evaluate(async () => {
      await Promise.all([...document.fonts].map(face => face.load()));
    });
    const logo = page.getByRole("img", { name: "MathQuest Live", exact: true });
    expect(await logo.evaluate((image: HTMLImageElement) => image.complete)).toBe(false);
    const positions = () => Promise.all(controls.map(control => control.boundingBox()));
    const before = await positions();
    delayed.resolve();
    await logo.evaluate((image: HTMLImageElement) => image.decode());
    const after = await positions();
    for (const [index, control] of controls.entries()) {
      await expect(control).toBeInViewport({ ratio: 1 });
      expect(Math.abs(before[index]!.y - after[index]!.y)).toBeLessThan(1);
    }
  });
}
