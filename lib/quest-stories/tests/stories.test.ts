import assert from "node:assert/strict";
import { test } from "node:test";
import {
  buildGenreFallbackEnding,
  buildGenreFallbackScene,
  CANONICAL_OPENINGS,
  CLASSIC_QUEST_GENRES,
  createLocalPlan,
  QUEST_GENRES,
  SEASONAL_QUEST_GENRES,
  seasonalChapterIndex,
} from "../src/index.js";

const expectedIndices = {
  8: [0, 3, 4, 7, 8, 11, 12, 15],
  12: [0, 1, 3, 4, 5, 7, 8, 9, 11, 12, 13, 15],
  16: Array.from({ length: 16 }, (_, index) => index),
};
const chapterTitles = {
  "Winter Lights": [
    "The Last Blue Ribbon",
    "A Song in the Snow",
    "The Fox’s Warmest Idea",
    "An Answer from the Hill",
    "A Pocketful of Green",
    "The Cave Plays Along",
    "A Bell with No String",
    "Green Takes Flight",
    "Lanterns on the Hill",
    "The Smallest Lantern",
    "The Snow Drum",
    "The Sky Tower",
    "A Sky Full of Listeners",
    "A Place for Quiet Notes",
    "A Star in the Lens",
    "The Color of a Chorus",
  ],
  "Christmas Express": [
    "The Robin in the Green Cap",
    "Room for Something Small",
    "The Ticket That Tickles",
    "A Box for Every Bright Idea",
    "The Star That Wouldn’t Open",
    "A Heart with Two Sides",
    "A Terrible Case of the Bows",
    "An Extra Seat for a Star",
    "The Bridge of Little Lights",
    "The Snowflake Stop",
    "Carriage Choir",
    "A Tree in Every Window",
    "The Ornament Parade",
    "The Bare Branch",
    "A Trick of the Light",
    "One Star to Go",
  ],
};

test("seasonal page positions and titles preserve each authored quest length", () => {
  for (const genre of SEASONAL_QUEST_GENRES) {
    const plan = createLocalPlan(genre);
    for (const [length, expected] of Object.entries(expectedIndices)) {
      const maxTurns = Number(length);
      for (let turn = 1; turn <= maxTurns; turn++) {
        const index = seasonalChapterIndex(genre, turn, maxTurns);
        assert.equal(index, expected[turn - 1]);
        const page = buildGenreFallbackScene(plan, {
          heroName: "Astra",
          turn,
          maxTurns,
        });
        assert.equal(page.sceneTitle, chapterTitles[genre][expected[turn - 1]]);
      }
      for (const turn of [0, -1, 1.5, maxTurns + 1, NaN]) {
        assert.throws(
          () => seasonalChapterIndex(genre, turn, maxTurns),
          RangeError,
        );
      }
    }
  }
});

test("every canonical world can complete all quest lengths with distinct choices and a personalized ending", () => {
  assert.equal(QUEST_GENRES.length, 26);
  for (const genre of QUEST_GENRES) {
    const plan = createLocalPlan(genre);
    assert.equal(plan.opening.genre, genre);
    for (const maxTurns of [8, 12, 16]) {
      let chosenAction: string | undefined;
      const titles = new Set<string>();
      for (let turn = 1; turn <= maxTurns; turn++) {
        const page = buildGenreFallbackScene(plan, {
          turn,
          maxTurns,
          heroName: "Astra",
          chosenAction,
        });
        titles.add(page.sceneTitle);
        assert.equal(page.safetyRating, "kid_safe");
        assert.deepEqual(
          page.choices.map((choice) => choice.id),
          ["A", "B", "C"],
        );
        assert.equal(
          new Set(page.choices.map((choice) => choice.label)).size,
          3,
        );
        assert.ok(page.storyText.includes("Astra"));
        chosenAction = page.choices[turn % 3].label;
      }
      assert.equal(titles.size, maxTurns);
      const ending = buildGenreFallbackEnding(plan, "Astra", chosenAction);
      assert.ok(ending.endingText.includes("Astra"));
      assert.ok(ending.badge.length > 0);
      assert.equal(ending.safetyRating, "kid_safe");
    }
  }
});

test("canonical plans reject object prototype names and give callers independent openings", () => {
  for (const genre of ["unknown", "__proto__", "constructor", "Surprise Me!"]) {
    assert.equal(createLocalPlan(genre).opening.genre, "Fantasy");
  }
  const plan = createLocalPlan("Winter Lights");
  const expected = { ...CANONICAL_OPENINGS["Winter Lights"] };
  plan.opening.helpers = "Changed in one session";
  assert.deepEqual(createLocalPlan("Winter Lights").opening, expected);
});

test("seasonal final decisions affect the final page for every quest length", () => {
  const prefixes = {
    "Winter Lights": ["One clear chime", "The fox sends", "A low hum grows"],
    "Christmas Express": [
      "On the last count",
      "The robin tips",
      "With each verse",
    ],
  };
  for (const genre of SEASONAL_QUEST_GENRES) {
    const plan = createLocalPlan(genre);
    for (const maxTurns of [8, 12, 16]) {
      const final = buildGenreFallbackScene(plan, {
        heroName: "Astra",
        maxTurns,
        turn: maxTurns,
      });
      for (const [index, choice] of final.choices.entries()) {
        const ending = buildGenreFallbackEnding(plan, "Astra", choice.label);
        assert.ok(
          ending.endingText.startsWith(prefixes[genre][index]),
          `${genre}: ${choice.label}: ${ending.endingText}`,
        );
      }
    }
  }
});

test("chapter positions use the authored length tiers for unsupported lengths", () => {
  for (const genre of SEASONAL_QUEST_GENRES) {
    for (const [maxTurns, length] of [
      [8.5, 8],
      [11, 8],
      [12.5, 12],
      [15, 12],
      [17, 16],
      [Infinity, 16],
    ]) {
      for (let turn = 1; turn <= length; turn++) {
        assert.equal(
          seasonalChapterIndex(genre, turn, maxTurns),
          expectedIndices[length as keyof typeof expectedIndices][turn - 1],
        );
      }
      assert.throws(
        () => seasonalChapterIndex(genre, length + 1, maxTurns),
        RangeError,
      );
    }
    for (const maxTurns of [0, 7, -1, NaN]) {
      assert.throws(() => seasonalChapterIndex(genre, 1, maxTurns), RangeError);
    }
  }
});

test("every classic world has its own encounter and three consequences in every length", () => {
  const encounters = new Set<string>();
  const reactions = new Set<string>();
  for (const genre of CLASSIC_QUEST_GENRES) {
    const plan = createLocalPlan(genre);
    const titles = new Set<string>();
    for (const [maxTurns, turn] of [[8, 3], [12, 4], [16, 5]]) {
      const progress = { turn, maxTurns, heroName: "Astra" };
      const page = buildGenreFallbackScene(plan, progress);
      titles.add(page.sceneTitle);
      encounters.add(page.sceneTitle);
      for (const { label } of page.choices) {
        const next = buildGenreFallbackScene(plan, {
          ...progress, turn: turn + 1, chosenAction: label,
        });
        reactions.add(next.storyText.split("\n\n")[0]);
      }
    }
    assert.equal(titles.size, 1, genre);
  }
  assert.equal(encounters.size, CLASSIC_QUEST_GENRES.length);
  assert.equal(reactions.size, CLASSIC_QUEST_GENRES.length * 3);
});


test("classic arrivals bring every world to a distinct illustrated destination", () => {
  const arrivals = new Set<string>();
  const responses = new Set<string>();
  for (const genre of CLASSIC_QUEST_GENRES) {
    const plan = createLocalPlan(genre);
    const titles = new Set<string>();
    for (const [maxTurns, turn] of [[8, 6], [12, 9], [16, 12]]) {
      const progress = { heroName: "Astra", turn, maxTurns };
      const page = buildGenreFallbackScene(plan, progress);
      titles.add(page.sceneTitle);
      arrivals.add(page.sceneTitle);
      const reactions = page.choices.map(({ label }) => buildGenreFallbackScene(plan, {
        ...progress, turn: turn + 1, chosenAction: label,
      }).storyText.split("\n\n")[0]);
      assert.equal(new Set(reactions).size, 3, genre);
      reactions.forEach(reaction => responses.add(reaction));
      for (const choice of page.choices) {
        assert.ok(choice.label.length <= 35, `${genre}: ${choice.label}`);
      }
      assert.ok(page.storyText.trim().split(/\s+/).length <= 52, genre);
      assert.ok(page.storyText.endsWith("?"));
    }
    assert.equal(titles.size, 1, genre);
  }
  assert.equal(arrivals.size, CLASSIC_QUEST_GENRES.length);
  assert.equal(responses.size, CLASSIC_QUEST_GENRES.length * 3);
});


test("the short map route establishes its rest stop before opening the route sketch", () => {
  for (const genre of CLASSIC_QUEST_GENRES) {
    const plan = createLocalPlan(genre);
    const opening = buildGenreFallbackScene(plan, { heroName: "Astra", maxTurns: 8, turn: 1 });
    for (const choice of opening.choices) {
      const next = buildGenreFallbackScene(plan, {
        heroName: "Astra", maxTurns: 8, turn: 2, chosenAction: choice.label,
      });
      assert.match(next.storyText, /The trail leads to a rest stop\./);
      assert.ok(next.storyText.indexOf("rest stop") < next.storyText.indexOf("springy route sketch"));
    }
    for (const maxTurns of [8, 12, 16]) {
      const final = buildGenreFallbackScene(plan, { heroName: "Astra", maxTurns, turn: maxTurns });
      assert.equal(/arrives|reaches|have reached|Inside /.test(final.storyText), false);
      assert.ok(final.storyText.includes(plan.opening.objective));
    }
  }
});
