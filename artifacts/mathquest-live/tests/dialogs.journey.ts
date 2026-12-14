import { expect, test, type Page } from "@playwright/test";

async function checkClose(page: Page, last: string) {
  const dialog = page.getByRole("dialog");
  const close = dialog.getByRole("button", { name: "Close", exact: true });
  const target = dialog.locator(last);
  await target.scrollIntoViewIfNeeded();
  await expect(target).toBeInViewport({ ratio: 0.95 });
  await expect(close).toBeInViewport({ ratio: 1, timeout: 1200 });
  await expect(dialog.getByRole("heading").first()).toBeInViewport({ ratio: 1, timeout: 1200 });
  await close.click();
  await expect(dialog).toBeHidden();
}

for (const size of [{ width: 320, height: 568 }, { width: 568, height: 320 }]) {
  test(`short screens keep dialog titles and Close visible at ${size.width}px`, async ({ page }) => {
    await page.setViewportSize(size);
    await page.goto("/");
    const button = (id: string) => page.getByTestId("button-" + id);
    await button("mute").click();
    await button("app-info").click();
    await expect(page.getByRole("heading", { name: "How to play" })).toBeInViewport({ ratio: 1, timeout: 1200 });
    await page.getByText("About the creator and external links").click();
    await checkClose(page, ".about-credit");
    await expect(button("app-info")).toBeFocused();
    await button("quick-start").click();
    if (size.width === 320) {
      await expect(button("randomize-hero-begin")).toBeInViewport({ ratio: 1 });
    }
    await checkClose(page, '[data-testid="button-randomize-hero-begin"]');
    await expect(button("quick-start")).toBeFocused();
    await button("quick-start").click();
    await button("randomize-hero-begin").click();
    await button("choice-A").waitFor();
    await button("quest-settings").click();
    await checkClose(page, ".color-option:last-child");
    await expect(button("quest-settings")).toBeFocused();
    await expect(button("choice-A")).toBeVisible();
  });
}
