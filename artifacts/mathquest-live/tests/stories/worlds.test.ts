import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import {
  ALLOWED_ADVENTURE_SEEDS,
  ALLOWED_ANCESTRIES,
  ALLOWED_CLASSES,
  ALLOWED_DIFFICULTIES,
  ALLOWED_HERO_NAMES,
  ALLOWED_MAX_TURNS,
  ALLOWED_PRONOUNS,
} from "../../../api-server/src/routes/game/storyPrompt.js";
import { CLASSIC_QUEST_GENRES as classicStories } from "../../../api-server/src/routes/game/storyData.js";
import {
  CLASSIC_QUEST_GENRES, HERO_ANCESTRIES, HERO_CLASSES, HERO_NAMES, HERO_PRONOUNS,
  QUEST_GENRES, SEASONAL_QUEST_GENRES, SURPRISE_GENRE, pickConcreteGenre,
} from "../../src/adventureOptions";
import { DIFFICULTY_OPTIONS } from "../../src/math/floridaBestMath";
import { QUEST_LENGTH_OPTIONS } from "../../src/questLengths";
import { buildQuickStartSession } from "../../src/quickStart";
import { epilogueArt, sceneArt, worldArt } from "../../src/sceneArt";

function assertSameOptions(client: readonly string[], api: readonly string[]) {
  assert.deepEqual([...new Set(client)].sort(), [...api].sort());
  assert.equal(client.length, api.length);
}

test("every selectable preset is accepted by the API, including both opt-in adventures", () => {
  assertSameOptions(HERO_ANCESTRIES, ALLOWED_ANCESTRIES);
  assertSameOptions(HERO_NAMES, ALLOWED_HERO_NAMES);
  assertSameOptions(HERO_CLASSES, ALLOWED_CLASSES);
  assertSameOptions(HERO_PRONOUNS, ALLOWED_PRONOUNS.filter(value => value !== "they/them"));
  assertSameOptions(DIFFICULTY_OPTIONS.map(item => item.value), ALLOWED_DIFFICULTIES);
  assert.deepEqual(QUEST_LENGTH_OPTIONS.map(item => item.maxTurns), ALLOWED_MAX_TURNS);
  assertSameOptions(QUEST_GENRES, ALLOWED_ADVENTURE_SEEDS);
  assert.deepEqual(CLASSIC_QUEST_GENRES, classicStories);
  for (const world of [...classicStories, ...SEASONAL_QUEST_GENRES]) {
    assert.equal(pickConcreteGenre(world), world);
  }
});

test("Surprise offers every classic story, avoids back-to-back repeats and never opts into a holiday", (t) => {
  const random = t.mock.method(Math, "random", () => 0);
  let previous = buildQuickStartSession("Easy", 8);
  for (const [index, world] of classicStories.entries()) {
    random.mock.mockImplementation(() => (index + 0.5) / classicStories.length);
    assert.equal(pickConcreteGenre(SURPRISE_GENRE), world);
    assert.equal(pickConcreteGenre("unknown"), world);
    assert.equal(buildQuickStartSession("Easy", 8).adventureSeed, world);
    const next = buildQuickStartSession("Easy", 8, previous);
    assert.ok(CLASSIC_QUEST_GENRES.includes(next.adventureSeed));
    assert.notEqual(next.adventureSeed, previous.adventureSeed);
    assert.notEqual(next.hero.name, previous.hero.name);
    assert.notEqual(next.colorSchemeId, previous.colorSchemeId);
    assert.notDeepEqual([next.hero.ancestry, next.hero.className], [previous.hero.ancestry, previous.hero.className]);
    previous = next;
  }
});

function checkArt(url: string) {
  assert.match(url, /^\/images\/worlds\/[a-z-]+\.webp$/);
  const file = readFileSync(new URL("../../public" + url, import.meta.url));
  assert.equal(file.toString("ascii", 8, 12), "WEBP", url);
}

test("every seasonal chapter and ending has a distinct local illustration and description", () => {
  checkArt("/images/worlds/surprise.webp");
  for (const genre of classicStories) checkArt(worldArt(genre));
  for (const genre of SEASONAL_QUEST_GENRES) {
    for (const suffix of ["badge", "panorama", "small"]) checkArt(worldArt(genre, suffix));
    for (const maxTurns of ALLOWED_MAX_TURNS) {
      const session = buildQuickStartSession("Medium", maxTurns, null, genre);
      assert.equal(session.maxTurns, maxTurns);
      assert.equal(session.adventureSeed, genre);
      const illustrations = new Map<string, string>();
      for (let turn = 1; turn <= maxTurns; turn++) {
        const art = sceneArt(genre, turn, maxTurns);
        assert.ok(art);
        assert.match(art.alt, genre === "Winter Lights" ? /fox|chime|spark|hill|owl|friends|telescope|bell/i : /robin|star|train|express|rabbit|mouse|tree|bear|duckling/i);
        checkArt(art.url);
        illustrations.set(art.url, art.alt);
      }
      assert.equal(illustrations.size, maxTurns);
      assert.equal(new Set(illustrations.values()).size, illustrations.size);
      const ending = sceneArt(genre, maxTurns, maxTurns, true);
      assert.ok(ending && !illustrations.has(ending.url));
      checkArt(ending.url);
      const epilogue = epilogueArt(genre);
      assert.ok(epilogue && !illustrations.has(epilogue.url) && epilogue.url !== ending.url);
      checkArt(epilogue.url);
    }
  }
});

test("bonus illustrations match the events in a full-length story", () => {
  assert.match(sceneArt("Winter Lights", 15, 16)!.alt, /star.*telescope/);
  assert.match(sceneArt("Christmas Express", 11, 16)!.alt, /rabbits sing/);
  assert.match(sceneArt("Christmas Express", 14, 16)!.alt, /duckling/);
  assert.equal(epilogueArt("Fantasy"), undefined);
});

test("classic stories illustrate the setting, map, encounter, destination and ending", () => {
  const files = new Set<string>();
  const descriptions = new Set<string>();
  for (const genre of CLASSIC_QUEST_GENRES) {
    for (const [maxTurns, crossing] of [[8, 3], [12, 4], [16, 5]]) {
      const pages = Array.from({ length: maxTurns }, (_, i) => sceneArt(genre, i + 1, maxTurns)!);
      const ending = sceneArt(genre, maxTurns, maxTurns, true);
      assert.ok(ending, genre);
      assert.equal(pages[0].url, worldArt(genre));
      assert.equal(pages[1].url, worldArt(genre, "map"));
      assert.equal(pages[crossing - 1].url, worldArt(genre, "crossing"));
      assert.equal(pages.at(-1)?.url, worldArt(genre, "arrival"));
      assert.equal(ending.url, worldArt(genre, "finale"));
      for (const art of [...pages, ending]) {
        assert.ok(art.alt.length >= 20 && art.alt.length <= 130);
        if (!files.has(art.url)) checkArt(art.url);
        files.add(art.url);
        descriptions.add(art.alt);
      }
    }
  }
  assert.equal(files.size, CLASSIC_QUEST_GENRES.length * 5);
  assert.equal(files.size, descriptions.size);
  assert.match(sceneArt("Clockwork / Invention", 3, 8)!.alt, /mouse/);
  assert.match(sceneArt("Clockwork City", 4, 12)!.alt, /bird/);
  assert.equal(sceneArt("__proto__", 1, 8), undefined);
  assert.equal(sceneArt("unknown", 8, 8, true), undefined);
});
