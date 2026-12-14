import { expect, test, type Page } from "@playwright/test";
import { fileURLToPath } from "node:url";

const pending = {
  enabled: true, status: "pending", alt: "A tiny owl waiting for the light",
  imageId: "imgjob_owl", statusUrl: "/api/images/status/imgjob_owl",
};
const ready = {
  enabled: true, status: "ready", alt: "A little owl with a book",
  imageId: "img_owl", url: "/api/images/img_owl",
};

async function openIllustration(page: Page, image: unknown) {
  await page.route("**/api/game/start", route => route.fulfill({ json: {
    sceneTitle: "The Owl in the Snow", storyText: "Three snowy paths meet here.",
    choices: ["Try the hill", "Ask the owl", "Watch the stars"].map((label, i) => ({ label, id: "ABC"[i] })),
    storySummary: "An owl rested in the snow.", safetyRating: "kid_safe", episodeId: "episode_owl", image,
  } }));
  await page.addInitScript(() => {
    window.__MATHQUEST_IMAGE_POLL_INTERVAL_MS__ = 80;
    window.__MATHQUEST_IMAGE_MAX_POLL_ATTEMPTS__ = 3;
  });
  await page.goto("/");
  await page.getByTestId("button-mute").click();
  await page.getByTestId("button-quick-start").click();
  await page.getByTestId("button-quick-world-winter-lights").click();
  await page.getByTestId("button-randomize-hero-begin").click();
  await expect(page.getByRole("heading", { name: "The Owl in the Snow" })).toBeVisible();
  return page.locator(".scene-image img");
}

test("a transient image service failure recovers in place and the full view uses the same art", async ({ page }) => {
  let polls = 0;
  await page.route("**" + pending.statusUrl, route => route.fulfill(++polls === 1 ? { status: 503 } : { json: ready }));
  await page.route("**" + ready.url, route => route.fulfill({
    path: fileURLToPath(new URL("../public/images/worlds/winter-lights-arrival.webp", import.meta.url)),
  }));
  const art = await openIllustration(page, pending);
  await expect(art).toHaveAttribute("src", ready.url);
  await expect(art).toHaveAttribute("alt", ready.alt);
  await expect(page.getByRole("status").filter({ hasText: /Illustration/ })).toHaveCount(0);
  await page.getByRole("button", { name: "View full illustration" }).click();
  await expect(page.getByRole("dialog").getByRole("img")).toHaveAttribute("src", ready.url);
  await page.keyboard.press("Escape");
  await expect(page.getByRole("button", { name: "View full illustration" })).toBeFocused();
  expect(polls).toBe(2);
});

test("a generated picture that fails to decode falls back to a readable local illustration", async ({ page }) => {
  await page.route("**" + ready.url, route => route.fulfill({ contentType: "image/webp", body: "corrupt image" }));
  const art = await openIllustration(page, ready);
  await expect(art).toHaveAttribute("src", "/images/worlds/winter-lights.webp");
  await expect(art).toHaveAttribute("alt", /white fox/);
  expect(await art.evaluate(async (img: HTMLImageElement) => { await img.decode(); return img.naturalWidth; })).toBeGreaterThan(0);
  await expect(page.getByTestId("button-choice-C")).toBeEnabled();
});

test("a stalled poll has a deadline and never overlaps with another request", async ({ page }) => {
  let attempts = 0;
  await page.route("**" + pending.statusUrl, () => { attempts++; });
  const request = page.waitForEvent("requestfailed", request => request.url().endsWith(pending.statusUrl));
  const art = await openIllustration(page, pending);
  await expect(page.getByText("Illustration still loading...")).toBeVisible();
  await expect(page.getByTestId("button-choice-A")).toBeEnabled();
  await request;
  await expect(art).toHaveAttribute("src", "/images/worlds/winter-lights.webp");
  await expect(page.getByText("Illustration still loading...")).toHaveCount(0);
  expect(attempts).toBe(1);
});

for (const [label, image] of [
  ["mismatched identifier", { ...ready, url: "/api/images/img_unrelated" }],
  ["off-site poll", { ...pending, statusUrl: "https://example.invalid/api/images/status/imgjob_owl" }],
  ["another API route", { ...pending, statusUrl: "/api/images/status/imgjob_owl/../../game/start" }],
]) {
  test(`invalid illustration references cannot fetch a ${label}`, async ({ page }) => {
    const requests: string[] = [];
    await page.route(/example\.invalid|\/api\/images\/|\/api\/game\/start\?/, route => {
      requests.push(route.request().url());
      return route.abort();
    });
    const art = await openIllustration(page, image);
    await expect(art).toHaveAttribute("src", "/images/worlds/winter-lights.webp");
    await expect(page.getByText("Illustration still loading...")).toHaveCount(0);
    expect(requests).toEqual([]);
  });
}

test("a page without an illustration uses the full reading column", async ({ page }) => {
  await page.route("**/images/worlds/winter-lights.webp", route => route.abort());
  const art = await openIllustration(page, null);
  await expect(art).toHaveCount(0);
  for (const width of [1280, 990, 390]) {
    await page.setViewportSize({ width, height: 800 });
    const story = await page.locator(".story-spread").boundingBox();
    const text = await page.locator(".story-copy").boundingBox();
    expect(text!.width, `reading column at ${width}`).toBeCloseTo(story!.width, 0);
    await expect(page.getByTestId("button-choice-C")).toBeEnabled();
  }
});
