import { expect, test } from "@playwright/test";

test("music and effects have independent keyboard controls and reset on refresh", async ({ page }) => {
  await page.route("**/*.mp3", route => route.abort());
  const music = page.getByRole("slider", { name: "Background music volume" });
  const effects = page.getByRole("slider", { name: "Sound effects volume" });
  const openSettings = async () => {
    await page.getByTestId("button-begin-quest").click();
    await page.getByTestId("button-quest-settings").click();
  };
  await page.goto("/");
  await openSettings();
  await expect(music).toHaveValue("50");
  await expect(effects).toHaveValue("65");
  await music.press("ArrowLeft");
  await effects.press("ArrowRight");
  await expect(music).toHaveAttribute("aria-valuetext", "45%");
  await expect(effects).toHaveAttribute("aria-valuetext", "70%");
  await page.getByRole("button", { name: /^Navigation Sound Effects / }).click();
  await page.keyboard.press("Escape");
  await page.getByTestId("button-setup-next").click();
  await page.getByTestId("button-quest-settings").click();
  await expect(effects).toHaveValue("70");
  await expect(page.getByRole("button", { name: /^Navigation Sound Effects / })).toHaveAttribute("aria-pressed", "false");
  await page.reload();
  await openSettings();
  await expect(music).toHaveValue("50");
  await expect(effects).toHaveValue("65");
  await expect(page.getByRole("button", { name: /^Navigation Sound Effects / })).toHaveAttribute("aria-pressed", "true");
});

test("a device without audio APIs can start a quest and move through setup", async ({ page }) => {
  await page.addInitScript(() => {
    Reflect.deleteProperty(window, "AudioContext");
    Reflect.deleteProperty(window, "Audio");
  });
  const errors: string[] = [];
  page.on("pageerror", error => errors.push(error.message));
  await page.goto("/");
  await page.getByTestId("button-begin-quest").click();
  await page.getByTestId("button-setup-next").click();
  await expect(page.getByTestId("button-name-Astra")).toBeVisible();
  expect(errors).toEqual([]);
});

test("a muted title does not create either audio channel", async ({ page }) => {
  await page.addInitScript(() => {
    for (const property of ["AudioContext", "Audio"] as const) {
      Object.defineProperty(window, property, { value: class {
        constructor() {
          document.documentElement.dataset.audioAttempt = property;
          throw new Error("No audio expected before unmuting");
        }
      } });
    }
  });
  await page.goto("/");
  await page.getByTestId("button-mute").click();
  await page.getByTestId("button-begin-quest").click();
  await page.getByTestId("button-setup-next").click();
  await expect(page.getByTestId("button-name-Astra")).toBeVisible();
  await expect(page.locator("html")).not.toHaveAttribute("data-audio-attempt");
});

test("a school device blocking audio construction still lets students begin", async ({ page }) => {
  await page.addInitScript(() => {
    for (const name of ["AudioContext", "Audio"]) {
      Object.defineProperty(window, name, { value: class {
        constructor() { throw new DOMException("Playback disabled", "NotAllowedError"); }
      } });
    }
  });
  const errors: string[] = [];
  page.on("pageerror", e => errors.push(e.message));
  await page.goto("/");
  await page.getByTestId("button-begin-quest").click();
  expect(errors).toEqual([]);
  await expect(page.getByTestId("button-setup-next")).toBeVisible({ timeout: 2500 });
});

test("narration lowers effects and restores the latest level when reading stops", async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(window, "SpeechSynthesisUtterance", { value: class {} });
    Object.defineProperty(window, "speechSynthesis", { value: {
      getVoices: () => [], speak() {}, cancel() {},
    } });
    AudioNode.prototype.connect = new Proxy(AudioNode.prototype.connect, {
      apply(connect, node, args) {
        if (node instanceof GainNode && args[0] === node.context.destination) {
          Object.defineProperty(window, "effectsLevel", { get: () => node.gain.value });
        }
        return Reflect.apply(connect, node, args);
      },
    });
  });
  const level = () => page.evaluate(() => Reflect.get(window, "effectsLevel") as number);
  await page.goto("/");
  await page.getByTestId("button-quick-start").click();
  await page.getByTestId("button-randomize-hero-begin").click();
  const read = page.getByRole("button", { name: "Read Story" });
  await expect(read).toBeVisible();
  await expect.poll(level).toBeCloseTo(0.65, 2);
  await read.click();
  await expect.poll(level, { timeout: 1600 }).toBeLessThan(0.15);
  await page.getByTestId("button-quest-settings").click();
  const slider = page.getByRole("slider", { name: "Sound effects volume" });
  await slider.press("ArrowLeft");
  await expect(slider).toHaveValue("60");
  await page.keyboard.press("Escape");
  await expect.poll(level).toBeLessThan(0.15);
  await page.getByRole("button", { name: "Stop Reading" }).click();
  await expect.poll(level).toBeCloseTo(0.6, 2);
});

test("a slow audio unlock drops stale cues and allows the next click", async ({ page }) => {
  await page.clock.install();
  await page.addInitScript(() => {
    let events = 0;
    let ready = false;
    let resume: () => void;
    const started = new Promise<void>(resolve => { resume = resolve; });
    Object.defineProperty(window, "releaseOutput", { value: () => { ready = true; resume(); } });
    Object.defineProperty(window, "queuedCues", { get: () => events });
    Object.defineProperty(AudioContext.prototype, "state", { get: () => ready ? "running" : "suspended" });
    AudioContext.prototype.resume = () => started;
    for (const node of [OscillatorNode, AudioBufferSourceNode]) {
      const start = node.prototype.start;
      node.prototype.start = new Proxy(start, {
        apply(play, voice, params) {
          events++;
          return Reflect.apply(play, voice, params);
        },
      });
    }
  });
  await page.goto("/");
  await page.getByTestId("button-quick-start").click();
  await page.getByTestId("button-randomize-hero-begin").click();
  await page.getByTestId("button-choice-A").waitFor();
  const count = () => page.evaluate(() => Reflect.get(window, "queuedCues"));
  expect(await count()).toBe(0);
  await page.clock.fastForward(1000);
  await page.evaluate(() => Reflect.get(window, "releaseOutput")());
  expect(await count()).toBe(0);
  await page.getByTestId("button-quest-settings").click();
  expect(await count()).toBeGreaterThan(0);
});
