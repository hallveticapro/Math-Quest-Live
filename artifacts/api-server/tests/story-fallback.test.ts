import assert from "node:assert/strict";
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import { after, before, test } from "node:test";
import express from "express";
import type {} from "pino-http";
import { GENRE_PROFILES, QUEST_GENRES } from "../src/routes/game/storyData.js";
import { createEpisodePlan } from "../src/routes/game/storyPrompt.js";
import { buildGenreFallbackEnding, buildGenreFallbackScene } from "../src/routes/game/storyFallbacks.js";
import { checkEndingSafety, checkStoryTurnSafety } from "../src/routes/game/safety.js";

process.env.OPENAI_API_KEY = "";
process.env.ENABLE_IMAGE_GENERATION = "false";
const { default: router } = await import("../src/routes/game/gameRoutes.js");
const app = express();
app.use(express.json());
app.use((req, _res, next) => {
  Object.assign(req, { log: { error() {}, warn() {} } });
  next();
});
app.use(router);
const server = createServer(app);
let baseUrl = "";
const common = {
  hero: { name: "Astra", pronouns: "she/her", ancestry: "Human", className: "Wizard" },
  difficulty: "Easy",
};
before(async () => {
  await new Promise<void>(resolve => server.listen(0, "127.0.0.1", resolve));
  baseUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});
after(async () => {
  server.closeAllConnections();
  await new Promise<void>((resolve, reject) => server.close(error => error ? reject(error) : resolve()));
});
async function post(path: string, body: object) {
  const response = await fetch(`${baseUrl}${path}`, {
    method: "POST", headers: { "Content-Type": "application/json", Connection: "close" }, body: JSON.stringify(body),
  }).catch(error => { throw new Error(`${path}: ${String(error.cause)}`, { cause: error }); });
  const text = await response.text();
  assert.equal(response.status, 200, `${path}: ${text}`);
  return JSON.parse(text);
}

test("every genre has distinct, safe chapters through all supported quest lengths", () => {
  for (const adventureSeed of QUEST_GENRES) {
    for (const maxTurns of [8, 12, 16]) {
      const plan = createEpisodePlan({ ...common, adventureSeed, maxTurns });
      const titles = new Set<string>();
      const stories = new Set<string>();
      const choices = new Set<string>();
      for (let turn = 1; turn <= maxTurns; turn += 1) {
        const scene = buildGenreFallbackScene(plan, { turn, maxTurns, heroName: "Astra" });
        assert.equal(checkStoryTurnSafety(scene), true, `${adventureSeed} ${turn}`);
        if (turn === 1) assert.ok(scene.storyText.includes(plan.opening.setting));
        assert.ok(scene.storySummary.includes(plan.opening.setting));
        assert.ok(scene.storyText.includes("Astra"));
        assert.ok(scene.storyText.includes("\n\n"));
        assert.ok(scene.storyText.endsWith("?"));
        assert.equal(new Set(scene.choices.map(choice => choice.label)).size, 3);
        titles.add(scene.sceneTitle);
        stories.add(scene.storyText);
        choices.add(scene.choices.map(choice => choice.label).join("|"));
      }
      assert.equal(titles.size, maxTurns, `${adventureSeed} needs new chapter titles`);
      assert.equal(stories.size, maxTurns, `${adventureSeed} needs new story developments`);
      assert.equal(choices.size, maxTurns, `${adventureSeed} needs new choices`);
      const ending = buildGenreFallbackEnding(plan, "Astra");
      assert.equal(checkEndingSafety(ending), true, adventureSeed);
      assert.ok(ending.endingText.includes(plan.opening.objective));
      assert.ok(ending.endingText.includes("Astra"));
    }
  }
});

test("every controlled setting, objective, helper and detail stays within the story contract", () => {
  for (const adventureSeed of QUEST_GENRES) {
    const plan = createEpisodePlan({ ...common, adventureSeed, maxTurns: 16 });
    const profile = GENRE_PROFILES[adventureSeed];
    for (const [property, values] of [
      ["setting", profile.settings], ["objective", profile.objectives],
      ["helpers", profile.helpers], ["detail", profile.details],
    ] as const) {
      for (const value of values) {
        const variant = { ...plan, opening: { ...plan.opening, [property]: value } };
        for (let turn = 1; turn <= 16; turn += 1) {
          const scene = buildGenreFallbackScene(variant, { turn, maxTurns: 16, heroName: "Lunamandia" });
          assert.equal(checkStoryTurnSafety(scene), true, `${adventureSeed} ${property} ${value} ${turn}`);
        }
        assert.equal(checkEndingSafety(buildGenreFallbackEnding(variant, "Lunamandia")), true);
      }
    }
  }
});

test("each selected action has a distinct concise consequence at every quest length", () => {
  const counts: number[] = [];
  for (const adventureSeed of QUEST_GENRES) {
    for (const maxTurns of [8, 12, 16]) {
      const plan = createEpisodePlan({ ...common, adventureSeed, maxTurns });
      for (let turn = 1; turn < maxTurns; turn += 1) {
        const scene = buildGenreFallbackScene(plan, { turn, maxTurns, heroName: "Astra" });
        const next = scene.choices.map(choice => buildGenreFallbackScene(plan, {
          turn: turn + 1, maxTurns, heroName: "Astra", chosenAction: choice.label,
        }));
        const consequences = next.map(chapter => chapter.storyText.split("\n\n")[0]);
        assert.equal(new Set(consequences).size, 3, `${adventureSeed} ${turn}`);
        for (const chapter of next) {
          const count = chapter.storyText.trim().split(/\s+/).length;
          assert.ok(count <= 75, `${adventureSeed} ${turn}: ${count} words`);
          assert.equal(chapter.storyText.startsWith("In "), false);
          assert.equal(chapter.storyText.includes("chooses to"), false);
          counts.push(count);
        }
      }
    }
  }
  assert.ok(counts.reduce((sum, count) => sum + count, 0) / counts.length < 55);
});

test("only an authored previous choice influences the next fallback chapter", () => {
  const plan = createEpisodePlan({ ...common, adventureSeed: "Fantasy", maxTurns: 8 });
  const opening = buildGenreFallbackScene(plan, { turn: 1, maxTurns: 8, heroName: "Astra" });
  const next = opening.choices.map(choice => buildGenreFallbackScene(plan, {
    turn: 2, maxTurns: 8, heroName: "Astra", chosenAction: choice.label,
  }));
  assert.equal(new Set(next.map(scene => scene.storyText)).size, 3);
  const unknown = buildGenreFallbackScene(plan, {
    turn: 2, maxTurns: 8, heroName: "Astra", chosenAction: "UNTRUSTED_CLIENT_MARKER",
  });
  assert.equal(JSON.stringify(unknown).includes("UNTRUSTED_CLIENT_MARKER"), false);
});

test("no-key routes preserve the same authored chapters through direct and prepared turns", async () => {
  for (const adventureSeed of QUEST_GENRES) {
    for (const maxTurns of [8, 12, 16]) {
      const data = { ...common, adventureSeed, maxTurns };
      let scene = await post("/start", data);
      assert.equal(checkStoryTurnSafety(scene), true);
      const episodeId = scene.episodeId;
      const titles = new Set([scene.sceneTitle]);
      for (let turn = 2; turn <= maxTurns; turn += 1) {
        const body = {
          ...data, episodeId, turn, storySummary: scene.storySummary,
          chosenAction: scene.choices[turn % 3].label, mathResult: "Solved a challenge.",
        };
        const direct = await post("/turn", body);
        const pending = await post("/prepare", { ...body, kind: "turn" });
        const prepared = await post("/resolve", { pendingId: pending.pendingId });
        assert.deepEqual(prepared.data, direct, `${adventureSeed} ${turn} parity`);
        assert.equal(checkStoryTurnSafety(direct), true);
        titles.add(direct.sceneTitle);
        scene = direct;
      }
      assert.equal(titles.size, maxTurns, `${adventureSeed} ${maxTurns} progression`);
      const body = {
        ...data, episodeId, turn: maxTurns, mathSolved: maxTurns,
        storySummary: scene.storySummary, chosenAction: scene.choices[0].label,
      };
      const ending = await post("/ending", body);
      const pending = await post("/prepare", { ...body, kind: "ending" });
      const prepared = await post("/resolve", { pendingId: pending.pendingId });
      assert.deepEqual(prepared.data, ending);
      assert.equal(checkEndingSafety(ending), true);
    }
  }
});

test("all final choices have different outcomes without reflecting unrecognized text", async () => {
  for (const adventureSeed of QUEST_GENRES) {
    const data = { ...common, adventureSeed, maxTurns: 8 };
    const plan = createEpisodePlan(data);
    const final = buildGenreFallbackScene(plan, { turn: 8, maxTurns: 8, heroName: "Astra" });
    const endings = final.choices.map(({ label }) => buildGenreFallbackEnding(plan, "Astra", label));
    assert.ok(endings.every(checkEndingSafety));
    assert.equal(new Set(endings.map(ending => ending.endingText)).size, 3, adventureSeed);
    assert.deepEqual(buildGenreFallbackEnding(plan, "Astra", "UNKNOWN_CHOICE"), buildGenreFallbackEnding(plan, "Astra"));

    const { episodeId, storySummary } = await post("/start", data);
    const legacyBody = { ...data, episodeId, storySummary, turn: 8, mathSolved: 8 };
    const legacyEnding = await post("/ending", legacyBody);
    assert.equal(checkEndingSafety(legacyEnding), true);
    assert.deepEqual(await post("/ending", { ...legacyBody, chosenAction: "UNKNOWN_CHOICE" }), legacyEnding);
  }
});
