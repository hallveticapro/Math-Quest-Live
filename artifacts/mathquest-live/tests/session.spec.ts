import { expect as baseExpect, test, type Page } from "@playwright/test";
import { resetMath, selectAction, solveGate } from "./mathSession";

const expect = baseExpect.configure({ timeout: 20_000 });
test.describe.configure({ timeout: 120_000 });

const scene = (title: string) => ({
  sceneTitle: title,
  storyText: "A friendly owl brings the map. Three paths lead to a bright discovery.",
  choices: [
    { id: "A", label: "Follow the shining map" },
    { id: "B", label: "Ask the friendly owl" },
    { id: "C", label: "Look for another clue" },
  ],
  storySummary: "The hero has found a map.",
  safetyRating: "kid_safe",
  image: null,
});

async function quickStart(page: Page, title: string) {
  resetMath(page);
  if ((await page.getByTestId("button-mute").getAttribute("aria-pressed")) === "false") {
    await page.getByTestId("button-mute").click();
  }
  await page.getByTestId("button-quick-start").click();
  await page.getByTestId("button-quick-start-easy").click();
  await page.getByTestId("button-quick-start-length-quick").click();
  await page.getByTestId("button-randomize-hero-begin").click();
  await expect(page.getByRole("heading", { name: title, exact: true })).toBeVisible();
}

async function exitQuest(page: Page) {
  await page.getByTestId("button-exit-quest").click();
  await page.getByTestId("button-exit-confirm").click();
  await expect(page.getByTestId("button-begin-quest")).toBeVisible();
}

test.beforeEach(async ({ page }) => {
  await page.route("**/*.mp3", route => route.abort());
});

test("a late abandoned preparation cannot resolve or clear the next quest", async ({ page }) => {
  let starts = 0;
  let prepares = 0;
  let directTurns = 0;
  const resolved: string[] = [];

  await page.addInitScript(() => {
    const originalFetch = window.fetch.bind(window);
    let prepares = 0;
    window.fetch = (input, init) => {
      if (String(input).endsWith("/api/game/prepare") && prepares++ === 0) {
        document.documentElement.dataset.heldQuestRequest = "prepare";
        return new Promise<Response>(resolve => {
          window.addEventListener("release-old-preparation", () => resolve(new Response(
            JSON.stringify({ pendingId: "old-preparation", kind: "turn", turn: 2 }),
            { headers: { "Content-Type": "application/json" } },
          )), { once: true });
        });
      }
      return originalFetch(input, init);
    };
  });
  await page.route("**/api/game/start", route => route.fulfill({ json: { ...scene(`Opening ${++starts}`), episodeId: `quest-${starts}` } }));
  await page.route("**/api/game/prepare", route => {
    prepares += 1;
    return route.fulfill({ json: { pendingId: "new-preparation", kind: "turn", turn: 2 } });
  });
  await page.route("**/api/game/resolve", route => {
    const { pendingId } = route.request().postDataJSON();
    resolved.push(pendingId);
    return route.fulfill({ json: { kind: "turn", turn: 2, data: scene(pendingId === "new-preparation" ? "The new quest continues" : "The abandoned quest") } });
  });
  await page.route("**/api/game/turn", route => {
    directTurns += 1;
    return route.fulfill({ json: scene("An unnecessary replacement") });
  });

  await page.goto("/");
  await quickStart(page, "Opening 1");
  await selectAction(page);
  await page.waitForFunction(() => document.documentElement.dataset.heldQuestRequest === "prepare");
  await solveGate(page);
  await exitQuest(page);
  await quickStart(page, "Opening 2");
  await selectAction(page);
  await expect.poll(() => prepares).toBe(1);
  await page.evaluate(() => window.dispatchEvent(new Event("release-old-preparation")));
  await page.waitForTimeout(500);
  expect(resolved).toEqual([]);
  await solveGate(page);
  await expect(page.getByRole("heading", { name: "The new quest continues" })).toBeVisible();
  expect(resolved).toEqual(["new-preparation"]);
  expect(directTurns).toBe(0);
});

test("exit cancels an opening request and permits an immediate new start", async ({ page }) => {
  let starts = 0;
  let releaseOpening!: () => void;
  const heldOpening = new Promise<void>(resolve => { releaseOpening = resolve; });
  const failed: string[] = [];
  page.on("requestfailed", request => { if (request.url().endsWith("/api/game/start")) failed.push(request.url()); });
  await page.route("**/api/game/start", async route => {
    const first = ++starts === 1;
    if (first) await heldOpening;
    await route.fulfill({ json: { ...scene(first ? "Old opening" : "Fresh opening"), episodeId: `quest-${starts}` } }).catch(() => undefined);
  });
  await page.goto("/");
  await page.getByTestId("button-quick-start").click();
  await page.getByTestId("button-randomize-hero-begin").click();
  await expect.poll(() => starts).toBe(1);
  await exitQuest(page);
  await expect.poll(() => failed.length).toBe(1);
  await quickStart(page, "Fresh opening");
  releaseOpening();
  await page.waitForTimeout(300);
  await expect(page.getByRole("heading", { name: "Fresh opening", exact: true })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Old opening", exact: true })).toHaveCount(0);
  expect(starts).toBe(2);
});

test("failed preparation and resolution fall back once after the math gate", async ({ page }) => {
  let prepares = 0;
  let resolves = 0;
  let directTurns = 0;
  await page.route("**/api/game/start", route => route.fulfill({ json: { ...scene("An open map"), episodeId: "quest" } }));
  await page.route("**/api/game/prepare", route => {
    prepares += 1;
    return prepares === 1
      ? route.fulfill({ status: 503, json: { error: "busy" } })
      : route.fulfill({ json: { pendingId: "next", kind: "turn", turn: 3 } });
  });
  await page.route("**/api/game/resolve", route => {
    resolves += 1;
    return route.fulfill({ status: 503, json: { error: "expired" } });
  });
  await page.route("**/api/game/turn", route => {
    directTurns += 1;
    return route.fulfill({ json: scene(`Recovered chapter ${directTurns + 1}`) });
  });
  await page.goto("/");
  await quickStart(page, "An open map");
  await selectAction(page, true);
  await expect.poll(() => prepares).toBe(1);
  expect(directTurns).toBe(0);
  await solveGate(page);
  await expect(page.getByRole("heading", { name: "Recovered chapter 2" })).toBeVisible();
  await selectAction(page);
  await expect.poll(() => prepares).toBe(2);
  expect(resolves).toBe(0);
  await solveGate(page);
  await expect(page.getByRole("heading", { name: "Recovered chapter 3" })).toBeVisible();
  expect(resolves).toBe(1);
  expect(directTurns).toBe(2);
});

for (const category of ["music", "effects"] as const) {
  test(`enabling ${category} after master mute leaves the other category muted`, async ({ page }) => {
    await page.goto("/");
    await page.getByTestId("button-mute").click();
    await page.getByTestId("button-begin-quest").click();
    await page.getByTestId("button-quest-settings").click();
    const music = page.getByRole("button", { name: /^Background Music / });
    const effects = page.getByRole("button", { name: /^Navigation Sound Effects / });
    await expect(music).toHaveAttribute("aria-pressed", "false");
    await expect(effects).toHaveAttribute("aria-pressed", "false");
    await (category === "music" ? music : effects).click();
    await expect(music).toHaveAttribute("aria-pressed", category === "music" ? "true" : "false");
    await expect(effects).toHaveAttribute("aria-pressed", category === "effects" ? "true" : "false");
  });
}

test("opening deadline permits the full configured story and cover window", async ({ page }) => {
  await page.addInitScript(() => {
    const originalFetch = window.fetch.bind(window);
    window.fetch = (input, init) => {
      if (!String(input).endsWith("/api/game/start")) return originalFetch(input, init);
      return new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(init.signal?.reason), { once: true });
      });
    };
  });
  await page.goto("/");
  await page.clock.install();
  await page.getByTestId("button-quick-start").click();
  await page.getByTestId("button-randomize-hero-begin").click();
  await expect(page.getByTestId("button-exit-quest")).toBeVisible();
  await page.clock.fastForward(240_000);
  await expect(page.getByRole("heading", { name: "The Map Needs a Hero", exact: true })).toHaveCount(0);
  await expect(page.getByTestId("button-choice-A")).toHaveCount(0);
  await page.clock.fastForward(10_001);
  await expect(page.getByRole("heading", { name: "The Map Needs a Hero", exact: true })).toBeVisible();
  await expect(page.getByTestId("button-choice-A")).toBeVisible();
});

test("an abandoned resolution failure cannot start replacement generation", async ({ page }) => {
  let starts = 0;
  let directTurns = 0;
  await page.addInitScript(() => {
    const originalFetch = window.fetch.bind(window);
    window.fetch = (input, init) => {
      if (String(input).endsWith("/api/game/resolve")) {
        document.documentElement.dataset.heldQuestRequest = "resolve";
        return new Promise<Response>(resolve => {
          window.addEventListener("release-old-resolution", () => resolve(new Response(
            JSON.stringify({ error: "expired" }),
            { status: 503, headers: { "Content-Type": "application/json" } },
          )), { once: true });
        });
      }
      return originalFetch(input, init);
    };
  });
  await page.route("**/api/game/start", route => route.fulfill({ json: { ...scene(`Opening ${++starts}`), episodeId: `quest-${starts}` } }));
  await page.route("**/api/game/prepare", route => route.fulfill({ json: { pendingId: "held-resolution", kind: "turn", turn: 2 } }));
  await page.route("**/api/game/turn", route => {
    directTurns += 1;
    return route.fulfill({ json: scene("Abandoned replacement") });
  });
  await page.goto("/");
  await quickStart(page, "Opening 1");
  await selectAction(page);
  await solveGate(page);
  await page.waitForFunction(() => document.documentElement.dataset.heldQuestRequest === "resolve");
  await exitQuest(page);
  await quickStart(page, "Opening 2");
  await page.evaluate(() => window.dispatchEvent(new Event("release-old-resolution")));
  await page.waitForTimeout(500);
  expect(directTurns).toBe(0);
  await expect(page.getByRole("heading", { name: "Opening 2", exact: true })).toBeVisible();
});

async function startWinterQuest(page: Page) {
  await page.goto("/");
  await page.getByTestId("button-mute").click();
  await page.getByTestId("button-quick-start").click();
  await page.getByRole("button", { name: "Winter Lights", exact: true }).click();
  await page.getByTestId("button-quick-start-easy").click();
  await page.getByTestId("button-quick-start-length-quick").click();
  await page.getByTestId("button-randomize-hero-begin").click();
}

test("a rate-limited class finishes the same story without retrying each gate", async ({ page }) => {
  const calls: string[] = [];
  await page.route("**/api/game/*", route => {
    const path = new URL(route.request().url()).pathname;
    calls.push(path);
    if (path === "/api/game/start") {
      return route.fulfill({ json: {
        ...scene("The special opening"),
        choices: [{ id: "A", label: "Ring the longest chime" }],
        bookOpening: { setting: "Silver Town", helpers: "Flurry", objective: "find the lights", detail: "the snow shines" },
      } });
    }
    return route.fulfill({ status: 429, json: { error: "rate_limited" } });
  });
  await startWinterQuest(page);
  await expect(page.getByRole("heading", { name: "The special opening" })).toBeVisible();
  const chapters = new Set<string>();
  for (let turn = 1; turn <= 8; turn++) {
    const title = page.locator("h1");
    await expect(title).toBeVisible();
    chapters.add(await title.innerText());
    await selectAction(page);
    await solveGate(page);
    if (turn === 1) {
      await expect(page.getByText("An Answer from the Hill", { exact: true })).toBeVisible();
      const prose = page.locator(".quest-prose");
      await expect(prose).toContainText("A low blue note ripples across the snow.");
      await expect(prose).toContainText("Flurry");
    }
  }
  expect(chapters.size).toBe(8);
  await expect(page.getByRole("heading", { name: "A Song the Sky Can See" })).toBeVisible();
  await expect(page.getByText("8 / 8 challenges solved")).toBeVisible();
  expect(calls).toEqual(["/api/game/start", "/api/game/prepare"]);
  await page.getByTestId("button-play-again").click();
  await expect(page.getByRole("heading", { name: "The special opening" })).toBeVisible();
  expect(calls).toHaveLength(3);
});

test("students can leave a stalled opening for an illustrated built-in quest", async ({ page }) => {
  await page.addInitScript(() => {
    const fetch = window.fetch.bind(window);
    window.fetch = (input, init) => {
      if (!String(input).endsWith("/api/game/start")) return fetch(input, init);
      init?.signal?.addEventListener("abort", () => document.body.dataset.stopped = "yes", { once: true });
      return new Promise<Response>(resolve => {
        window.addEventListener("release", () => resolve(Response.json({ sceneTitle: "Too late" })), { once: true });
      });
    };
  });
  await page.clock.install();
  await startWinterQuest(page);
  const skip = page.getByRole("button", { name: "Use built-in story" });
  await expect(skip).toHaveCount(0);
  await page.clock.fastForward(9_100);
  await skip.click();
  await expect(page.locator("body")).toHaveAttribute("data-stopped", "yes");
  await expect(page.getByRole("heading", { name: "The Last Blue Ribbon" })).toBeVisible();
  await page.evaluate(() => window.dispatchEvent(new Event("release")));
  await selectAction(page);
  await solveGate(page);
  await expect(page.getByRole("heading", { name: "An Answer from the Hill" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Too late" })).toHaveCount(0);
});

test("a missing server still offers a different chapter and choice response", async ({ page }) => {
  const requests: string[] = [];
  await page.route("**/api/game/*", route => {
    requests.push(route.request().url());
    return route.abort("internetdisconnected");
  });
  await startWinterQuest(page);
  await expect(page.getByRole("heading", { name: "The Last Blue Ribbon" })).toBeVisible();
  await selectAction(page, false, "C");
  await solveGate(page);
  await expect(page.locator(".quest-prose")).toContainText("The blue ribbon bends each time a chime swings.");
  expect(requests).toHaveLength(1);
});

test("a generated choice carries across the switch to the built-in book", async ({ page }) => {
  await page.route("**/api/game/*", route => {
    if (route.request().url().endsWith("/start")) {
      return route.fulfill({ json: {
        ...scene("A trail through Silver Town"),
        choices: [
          { id: "A", label: "Follow the sleigh tracks" },
          { id: "B", label: "Check the frozen fountain" },
          { id: "C", label: "Visit the ice library" },
        ],
        bookOpening: { setting: "Silver Town", helpers: "Flurry", objective: "find the lights", detail: "the snow shines" },
      } });
    }
    return route.fulfill({ status: 429, json: { error: "rate_limited" } });
  });

  await startWinterQuest(page);
  await selectAction(page, false, "B");
  await solveGate(page);
  await expect(page.getByRole("heading", { name: "An Answer from the Hill" })).toBeVisible();
  const prose = await page.locator(".quest-prose").innerText();
  expect(prose).toContain("Check the frozen fountain");
  expect(prose).toContain("Flurry");
  expect(prose).not.toMatch(/sleigh tracks|ice library|longest chime/);
});
