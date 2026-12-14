import assert from "node:assert/strict";
import { test } from "node:test";
import { buildImagePrompt } from "../src/images/imagePrompt.js";
import {
  CLASSIC_QUEST_GENRES, GENRE_PROFILES, isSeasonalGenre, QUEST_GENRES, SURPRISE_GENRE,
} from "../src/routes/game/storyData.js";
import { buildGenreFallbackEnding, buildGenreFallbackScene } from "../src/routes/game/storyFallbacks.js";
import { buildStartPrompt, createEpisodePlan, resolveSeed } from "../src/routes/game/storyPrompt.js";
import { checkEndingSafety, checkStoryTurnSafety } from "../src/routes/game/safety.js";

const common = {
  hero: { name: "Lunamandia", pronouns: "they/them", ancestry: "Starling", className: "Explorer" },
  difficulty: "Medium", maxTurns: 16,
};

test("Surprise Me and invalid lookups always select a classic world", t => {
  assert.equal(CLASSIC_QUEST_GENRES.length, 24);
  assert.deepEqual(QUEST_GENRES.filter(isSeasonalGenre), ["Winter Lights", "Christmas Express"]);
  assert.equal(isSeasonalGenre("__proto__"), false);
  for (const [i, expected] of CLASSIC_QUEST_GENRES.entries()) {
    const random = t.mock.method(Math, "random", () => (i + 0.5) / CLASSIC_QUEST_GENRES.length);
    for (const seed of [SURPRISE_GENRE, "constructor", "unknown"]) assert.equal(resolveSeed(seed).genre, expected);
    random.mock.restore();
  }
});

test("each seasonal opening has its own artwork direction and a complete classroom-safe story", () => {
  for (const adventureSeed of ["Winter Lights", "Christmas Express"] as const) {
    const winter = adventureSeed === "Winter Lights";
    const data = { ...common, adventureSeed };
    const plan = createEpisodePlan(data);
    const storyPrompt = buildStartPrompt(data, plan);
    const imagePrompt = buildImagePrompt({ ...data, kind: "intro", sceneTitle: adventureSeed, storyText: plan.centralProblem });
    for (const prompt of [storyPrompt, imagePrompt]) {
      assert.match(prompt, winter ? /arctic fox/i : /robin conductor/i);
      assert.match(prompt, winter ? /ice chimes/i : /handmade/i);
    }
    const profile = GENRE_PROFILES[adventureSeed];
    for (const setting of profile.settings) for (const objective of profile.objectives) {
      for (const helpers of profile.helpers) for (const detail of profile.details) {
        const variant = { ...plan, opening: { ...plan.opening, setting, objective, helpers, detail } };
        const first = buildGenreFallbackScene(variant, { heroName: common.hero.name, maxTurns: 8, turn: 1 });
        assert.ok(first.storyText.includes(helpers) && first.storyText.includes(detail));
        assert.ok(checkStoryTurnSafety(first));
        assert.ok(checkEndingSafety(buildGenreFallbackEnding(variant, common.hero.name)));
      }
    }
    for (const maxTurns of [8, 12, 16]) {
      let chosenAction = "";
      for (let turn = 1; turn <= maxTurns; turn++) {
        const scene = buildGenreFallbackScene(plan, { turn, maxTurns, heroName: common.hero.name, chosenAction });
        assert.doesNotMatch(scene.storyText, winter ? /christmas|ornament|holiday|santa/i : /arctic fox|aurora|santa/i);
        chosenAction = scene.choices[turn % 3].label;
      }
      const ending = buildGenreFallbackEnding(plan, common.hero.name, chosenAction);
      assert.equal(ending.badge, winter ? "Aurora Conductor" : "Christmas Star Keeper");
      assert.match(ending.endingText, winter ? /song/i : /star/i);
    }
  }
});
