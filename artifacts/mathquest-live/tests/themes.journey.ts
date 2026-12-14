import { expect, test, type Locator } from "@playwright/test";
import { COLOR_SCHEMES } from "../src/colorSchemes";

async function contrast(control: Locator, selector?: string) {
  return control.evaluate((node, child) => {
    const foreground = child ? node.querySelector(child)! : node;
    const luminance = (color: string) => {
      const [r, g, b] = color.match(/[\d.]+/g)!.map(channel => {
        const value = Number(channel) / 255;
        return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
      });
      return 0.2126 * r + 0.7152 * g + 0.0722 * b;
    };
    const fg = luminance(getComputedStyle(foreground).color);
    const bg = luminance(getComputedStyle(node).backgroundColor);
    return (Math.max(fg, bg) + 0.05) / (Math.min(fg, bg) + 0.05);
  }, selector);
}

for (const reducedMotion of ["reduce", "no-preference"] as const) {
  test(`story and exit controls keep their contrast on hover with motion set to ${reducedMotion}`, async ({ page }) => {
    await page.emulateMedia({ reducedMotion });
    await page.addInitScript(() => { window.speechSynthesis.speak = () => {}; });
    await page.goto("/");
    const button = (name: string) => page.getByTestId("button-" + name);
    await button("mute").click();
    await button("quick-start").click();
    await button("randomize-hero-begin").click();
    await button("choice-A").waitFor();
    for (const { id, name } of COLOR_SCHEMES) {
      await button("quest-settings").click();
      await button("settings-color-" + id).click();
      await page.keyboard.press("Escape");
      const choice = button("choice-A");
      await choice.hover();
      expect.soft(await contrast(choice), name + " choice").toBeGreaterThanOrEqual(4.5);
      expect.soft(await contrast(choice, ".path-arrow"), name + " arrow").toBeGreaterThanOrEqual(3);
      await page.getByRole("button", { name: "Read Story" }).click();
      const stop = page.getByRole("button", { name: "Stop Reading" });
      await stop.hover();
      expect.soft(await contrast(stop), name + " narration hover").toBeGreaterThanOrEqual(4.5);
      await stop.click();
      await button("exit-quest").click();
      const confirm = button("exit-confirm");
      expect.soft(await contrast(confirm), name + " exit").toBeGreaterThanOrEqual(4.5);
      await confirm.hover();
      expect.soft(await contrast(confirm), name + " exit hover").toBeGreaterThanOrEqual(4.5);
      await page.keyboard.press("Escape");
    }
  });
}
