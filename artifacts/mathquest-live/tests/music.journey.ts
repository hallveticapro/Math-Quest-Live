import { expect, test } from "@playwright/test";

declare global {
  interface Window {
    playedMusic: HTMLAudioElement[];
  }
}

for (const world of ["Winter Lights", "Christmas Express"]) {
  test(`${world} plays only its own opening music and resumes at the listening position`, async ({ page }) => {
    await page.addInitScript(() => {
      window.playedMusic = [];
      const play = HTMLAudioElement.prototype.play;
      HTMLAudioElement.prototype.play = function () {
        window.playedMusic.push(this);
        return play.call(this);
      };
    });
    const filenames = new Set<string>();
    page.on("request", request => {
      if (request.url().endsWith(".mp3")) filenames.add(decodeURIComponent(request.url().split("/").pop()!));
    });

    await page.goto("/");
    await page.getByTestId("button-quick-start").click();
    await page.getByRole("button", { name: world, exact: true }).click();
    expect(filenames.size).toBe(0);
    await page.getByTestId("button-randomize-hero-begin").click();
    await page.waitForFunction(() => window.playedMusic.at(-1)?.volume === .5 && window.playedMusic.at(-1)!.currentTime > .4);
    const duration = await page.evaluate(() => window.playedMusic[0].duration);
    expect(duration).toBeGreaterThan(100);
    const expected = new RegExp(`^${world}-[\\w-]+\\.mp3$`);
    expect([...filenames]).toEqual([expect.stringMatching(expected)]);

    await page.getByTestId("button-quest-settings").click();
    const toggle = page.getByRole("button", { name: /^Background Music / });
    await page.evaluate(() => { window.playedMusic[0].currentTime = 18; });
    await page.waitForFunction(() => window.playedMusic[0].currentTime >= 18 && !window.playedMusic[0].seeking);
    await toggle.click();
    await expect(toggle).toHaveAttribute("aria-pressed", "false");
    expect(await page.evaluate(() => window.playedMusic.every(audio => audio.paused && !audio.volume))).toBe(true);
    await toggle.click();
    await page.waitForFunction(() => {
      const current = window.playedMusic.at(-1);
      return current && !current.paused && current.volume === .5;
    });
    expect(await page.evaluate(() => window.playedMusic.at(-1)!.currentTime)).toBeGreaterThanOrEqual(18);
    expect([...filenames]).toEqual([expect.stringMatching(expected)]);
    await page.keyboard.press("Escape");
    await page.getByTestId("button-exit-quest").click();
    await page.getByTestId("button-exit-confirm").click();
    await page.waitForFunction(() => window.playedMusic.every(audio => audio.paused && !audio.getAttribute("src")));
  });
}
