import assert from "node:assert/strict";
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import { after, before, mock, test } from "node:test";
import express from "express";
import { GetEndingResponse, TakeTurnResponse, StartGameResponse, PrepareGameStepResponse, ResolvePreparedGameStepResponse, type StoryTurnResponse, type EndingResponse } from "@workspace/api-zod";
import { readResponse } from "./readResponse.js";
import type {} from "pino-http";

process.env.OPENAI_API_KEY = "isolated-test-key";
process.env.ENABLE_IMAGE_GENERATION = "false";
process.env.MAX_PENDING_TURNS = "100";
process.env.MAX_PENDING_TURNS_PER_CLIENT = "100";
process.env.MAX_EPISODE_PLANS = "1000";

let providerText = "";
const { openai } = await import("../src/lib/openaiClient.js");
assert.ok(openai);
const provider = mock.method(openai.chat.completions, "create", async () => ({
  id: "chatcmpl_local_fixture",
  object: "chat.completion" as const,
  created: 0,
  model: "isolated-fixture",
  choices: [
    {
      index: 0,
      finish_reason: "stop" as const,
      logprobs: null,
      message: {
        role: "assistant" as const,
        content: providerText,
        refusal: null,
      },
    },
  ],
}));
const { default: router } = await import("../src/routes/game/gameRoutes.js");
const app = express();
app.use(express.json());
app.use((req, _res, next) => {
  Object.assign(req, { log: { error() {}, warn() {} } });
  next();
});
app.use(router);
const server = createServer(app);
let origin = "";

before(async () => {
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  origin = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});
after(async () => {
  server.closeAllConnections();
  await new Promise<void>((resolve, reject) =>
    server.close((error) => (error ? reject(error) : resolve())),
  );
  mock.restoreAll();
});

const common = {
  hero: {
    name: "Astra",
    pronouns: "she/her",
    ancestry: "Human",
    className: "Wizard",
  },
  difficulty: "Easy",
  adventureSeed: "Fantasy",
  maxTurns: 8,
};
const turn = {
  ...common,
  turn: 2,
  storySummary: "The hero found a welcoming path.",
  chosenAction: "Read the map",
  mathResult: "Solved the math challenge.",
};
const ending = { ...turn, turn: 8, mathSolved: 8 };
const scene = {
  sceneTitle: "Provider fixture chapter",
  storyText: "Astra finds a shining path beside a friendly fox.",
  storySummary: "Astra and the fox found a path.",
  choices: [
    { id: "A", label: "Follow the path" },
    { id: "B", label: "Ask the fox" },
    { id: "C", label: "Inspect the map" },
  ],
  safetyRating: "kid_safe",
};
const reward = {
  endingTitle: "Provider fixture ending",
  endingText: "Astra and the fox place the final star on their map.",
  badge: "Fixture Pathfinder",
  safetyRating: "kid_safe",
};

async function post(path: string, body: unknown) {
  return fetch(`${origin}${path}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

async function generated(path: "start" | "turn" | "prepared turn"): Promise<StoryTurnResponse>;
async function generated(path: "ending" | "prepared ending"): Promise<EndingResponse>;
async function generated(path: "start" | "turn" | "ending" | "prepared turn" | "prepared ending"): Promise<StoryTurnResponse | EndingResponse>;
async function generated(
  path: "start" | "turn" | "ending" | "prepared turn" | "prepared ending",
) {
  const isEnding = path.endsWith("ending");
  const body = path === "start" ? common : isEnding ? ending : turn;
  const prepared = path.startsWith("prepared");
  const response = await post(
    prepared ? "/prepare" : `/${path}`,
    prepared ? { ...body, kind: isEnding ? "ending" : "turn" } : body,
  );
  assert.equal(response.status, 200, path);
  if (!prepared) return isEnding
    ? readResponse(response, GetEndingResponse)
    : readResponse(response, path === "start" ? StartGameResponse : TakeTurnResponse);
  const result = await readResponse(response, PrepareGameStepResponse);
  const resolved = await post("/resolve", { pendingId: result.pendingId });
  assert.equal(resolved.status, 200, path);
  const step = await readResponse(resolved, ResolvePreparedGameStepResponse);
  assert.equal(step.kind, isEnding ? "ending" : "turn");
  assert.equal(step.turn, isEnding ? 8 : 2);
  assert.equal(
    (await post("/resolve", { pendingId: result.pendingId })).status,
    404,
  );
  return step.data;
}

const routes = [
  "start",
  "turn",
  "ending",
  "prepared turn",
  "prepared ending",
] as const;

test("valid provider scenes and endings reach each public generation flow", async () => {
  for (const route of routes) {
    const expected = route.endsWith("ending") ? reward : scene;
    providerText = JSON.stringify(expected);
    const calls = provider.mock.callCount();
    const result = await generated(route);
    assert.equal(provider.mock.callCount(), calls + 1, route);
    for (const [key, value] of Object.entries(expected))
      assert.deepEqual(Reflect.get(result, key), value, `${route} ${key}`);
  }
});

test("the model supplies story copy only, including inside each action", async () => {
  for (const route of routes) {
    const expected = route.endsWith("ending") ? reward : scene;
    const extraFields = {
      internalNotes: "UNPUBLISHED_MODEL_FIELD",
      episodeId: "episode_from_model",
      bookOpening: { helpers: "UNPUBLISHED_MODEL_FIELD" },
      image: { status: "ready", url: "https://example.invalid/not-game-art" },
    };
    const choices = scene.choices.map(choice => ({ ...choice, ...extraFields }));
    providerText = JSON.stringify({ ...expected, ...extraFields, choices });
    const result = await generated(route);
    if (route === "start") {
      assert.ok("episodeId" in result && result.episodeId);
      assert.match(result.episodeId, /^episode_[0-9a-f-]{36}$/);
      delete result.episodeId;
      assert.ok("bookOpening" in result && result.bookOpening);
      assert.deepEqual(Object.keys(result.bookOpening).sort(), ["detail", "helpers", "objective", "setting"]);
      assert.ok(!JSON.stringify(result.bookOpening).includes("UNPUBLISHED_MODEL_FIELD"));
      delete result.bookOpening;
    }
    assert.deepEqual(result, expected, route);
  }
});

test("unsafe, HTML, oversized and malformed provider scenes become playable authored fallbacks", async () => {
  const cases: Array<[string, unknown]> = [
    [
      "unsafe story",
      { ...scene, storyText: "REJECTED_PROVIDER_MARKER weapon" },
    ],
    [
      "unsafe summary",
      { ...scene, storySummary: "REJECTED_PROVIDER_MARKER horror" },
    ],
    ["unsafe title", { ...scene, sceneTitle: "REJECTED_PROVIDER_MARKER gun" }],
    ["HTML story", { ...scene, storyText: "<b>REJECTED_PROVIDER_MARKER</b>" }],
    [
      "HTML choice",
      {
        ...scene,
        choices: [
          ...scene.choices.slice(0, 2),
          { id: "C", label: '<img src="REJECTED_PROVIDER_MARKER">' },
        ],
      },
    ],
    [
      "overlong story",
      { ...scene, storyText: "REJECTED_PROVIDER_MARKER " + "x".repeat(2001) },
    ],
    [
      "duplicate choice id",
      {
        ...scene,
        choices: [scene.choices[0], scene.choices[0], scene.choices[2]],
      },
    ],
    ["indistinguishable choices", {
      ...scene,
      choices: [scene.choices[0], { id: "B", label: " FOLLOW   the Path " }, scene.choices[2]],
    }],
    ["overlong padded action", {
      ...scene,
      choices: [scene.choices[0], { id: "B", label: "Check" + " ".repeat(90) }, scene.choices[2]],
    }],
    ["disguised personal information request", { ...scene, storyText: "What is your ＥＭＡＩＬ?" }],
    ["invisible formatting", { ...scene, storyText: "Astra sees a new\u202E door." }],
    ["word before trademark", { ...scene, storyText: "Real name™" }],
    ["wrapped personal information request", { ...scene, storyText: "Share a phone\nnumber." }],
    ["an email address", { ...scene, storyText: "Send it to nobody@example.invalid" }],
    ["off-site link", { ...scene, storyText: "Visit https://example.invalid for a secret." }],
    ["missing choice", { ...scene, choices: scene.choices.slice(0, 2) }],
    ["unrated scene", { ...scene, safetyRating: "unsafe" }],
    ["wrong shape", [scene]],
  ];
  for (const [name, value] of cases) {
    providerText = JSON.stringify(value);
    for (const route of ["start", "turn", "prepared turn"] as const) {
      const calls = provider.mock.callCount();
      const result = await generated(route);
      assert.equal(provider.mock.callCount(), calls + 1, `${route} ${name}`);
      assert.notEqual(result.sceneTitle, scene.sceneTitle, `${route} ${name}`);
      assert.equal(result.safetyRating, "kid_safe", `${route} ${name}`);
      assert.deepEqual(
        result.choices.map((choice: { id: string }) => choice.id),
        ["A", "B", "C"],
      );
      assert.ok(result.storyText.includes("Astra"), `${route} ${name}`);
      assert.doesNotMatch(
        JSON.stringify(result),
        /REJECTED_PROVIDER_MARKER|<\/?[a-z][^>]*>/i,
        `${route} ${name}`,
      );
    }
  }
  for (const text of [
    "REJECTED_PROVIDER_MARKER no JSON",
    '{"sceneTitle":',
    "null",
    "42",
  ]) {
    providerText = text;
    for (const route of ["start", "turn", "prepared turn"] as const) {
      const result = await generated(route);
      assert.equal(result.choices.length, 3, `${route} malformed JSON`);
      assert.equal(result.safetyRating, "kid_safe");
      assert.doesNotMatch(JSON.stringify(result), /REJECTED_PROVIDER_MARKER/);
    }
  }
});

test("unsafe or malformed provider endings become safe rewards in direct and prepared flows", async () => {
  const cases = [
    { ...reward, endingTitle: "REJECTED_PROVIDER_MARKER horror" },
    { ...reward, endingText: "REJECTED_PROVIDER_MARKER weapon" },
    { ...reward, endingText: "<script>REJECTED_PROVIDER_MARKER</script>" },
    { ...reward, endingText: "REJECTED_PROVIDER_MARKER " + "x".repeat(2201) },
    { ...reward, badge: "<b>REJECTED_PROVIDER_MARKER</b>" },
    { ...reward, safetyRating: "unsafe" },
    { endingTitle: "REJECTED_PROVIDER_MARKER" },
    null,
  ];
  for (const value of cases) {
    providerText = JSON.stringify(value);
    for (const route of ["ending", "prepared ending"] as const) {
      const result = await generated(route);
      assert.equal(result.endingTitle, "A Place on the Map");
      assert.equal(result.safetyRating, "kid_safe");
      assert.ok(result.endingText.includes("Astra"));
      assert.ok(result.badge.length > 0);
      assert.doesNotMatch(
        JSON.stringify(result),
        /REJECTED_PROVIDER_MARKER|<\/?[a-z][^>]*>/i,
      );
    }
  }
  providerText = "REJECTED_PROVIDER_MARKER malformed JSON";
  for (const route of ["ending", "prepared ending"] as const) {
    const result = await generated(route);
    assert.equal(result.endingTitle, "A Place on the Map");
    assert.doesNotMatch(JSON.stringify(result), /REJECTED_PROVIDER_MARKER/);
  }
});

test("preset and type validation rejects common invalid inputs before provider work", async () => {
  const invalid: Record<string, unknown>[] = [
    { hero: null },
    { hero: {} },
    { hero: { ...common.hero, name: "Freeform Student Name" } },
    { hero: { ...common.hero, pronouns: "custom words" } },
    { hero: { ...common.hero, ancestry: "Unlisted ancestry" } },
    { hero: { ...common.hero, className: "Unlisted role" } },
    { difficulty: "Grade 12" },
    { adventureSeed: "Freeform adventure" },
    { maxTurns: 0 },
    { maxTurns: 7 },
    { maxTurns: 8.5 },
    { maxTurns: 10000 },
    { maxTurns: "8" },
  ];
  for (const patch of invalid) {
    for (const [path, body] of [
      ["/start", common],
      ["/turn", turn],
      ["/ending", ending],
      ["/prepare", { ...turn, kind: "turn" }],
    ] as const) {
      const calls = provider.mock.callCount();
      const response = await post(path, { ...body, ...patch });
      assert.equal(response.status, 400, `${path} ${JSON.stringify(patch)}`);
      assert.deepEqual(await response.json(), {
        error: "Invalid request body",
      });
      assert.equal(provider.mock.callCount(), calls, path);
    }
  }
});

test("turn and prepared bounds reject invalid chapters and story state before provider work", async () => {
  const invalid: Record<string, unknown>[] = [
    { turn: 0 },
    { turn: -1 },
    { turn: 9 },
    { turn: 2.5 },
    { turn: "2" },
    { storySummary: " " },
    { storySummary: "x".repeat(1601) },
    { storyHistory: "x".repeat(12001) },
    { chosenAction: " " },
    { chosenAction: "x".repeat(91) },
  ];
  for (const patch of invalid) {
    for (const path of ["/turn", "/prepare"] as const) {
      const calls = provider.mock.callCount();
      const response = await post(path, { ...turn, kind: "turn", ...patch });
      assert.equal(
        response.status,
        400,
        `${path} ${JSON.stringify(patch).slice(0, 120)}`,
      );
      assert.equal(provider.mock.callCount(), calls, path);
    }
  }
  for (const mathResult of [" ", "x".repeat(161), null, 4]) {
    const calls = provider.mock.callCount();
    assert.equal((await post("/turn", { ...turn, mathResult })).status, 400);
    assert.equal(provider.mock.callCount(), calls);
  }
});

test("ending and preparation boundaries reject invalid solved counts and kinds before provider work", async () => {
  for (const mathSolved of [-1, 9, 1.5, "8", null, undefined]) {
    for (const path of ["/ending", "/prepare"] as const) {
      const calls = provider.mock.callCount();
      const response = await post(path, {
        ...ending,
        kind: "ending",
        mathSolved,
      });
      assert.equal(
        response.status,
        400,
        `${path} mathSolved ${String(mathSolved)}`,
      );
      assert.equal(provider.mock.callCount(), calls, path);
    }
  }
  for (const kind of ["start", "unknown", null, 2]) {
    const calls = provider.mock.callCount();
    assert.equal((await post("/prepare", { ...turn, kind })).status, 400);
    assert.equal(provider.mock.callCount(), calls);
  }
  for (const pendingId of ["", "not-pending", null, 5]) {
    const calls = provider.mock.callCount();
    assert.equal((await post("/resolve", { pendingId })).status, 400);
    assert.equal(provider.mock.callCount(), calls);
  }
});

test("ending chapters and story state obey the same public bounds as turns", async () => {
  for (const patch of [
    { turn: 0 },
    { turn: 9 },
    { turn: 2.5 },
    { chosenAction: " " },
    { chosenAction: "x".repeat(91) },
    { storySummary: " " },
    { storySummary: "x".repeat(1601) },
    { storyHistory: "x".repeat(12001) },
  ]) {
    const calls = provider.mock.callCount();
    assert.equal(
      (await post("/ending", { ...ending, ...patch })).status,
      400,
      JSON.stringify(patch).slice(0, 120),
    );
    assert.equal(provider.mock.callCount(), calls);
  }
});

test("maximum valid story fields still reach generation instead of rejecting the whole boundary", async () => {
  providerText = JSON.stringify(scene);
  const boundary = {
    ...turn,
    storySummary: "s".repeat(1600),
    storyHistory: "h".repeat(12000),
    chosenAction: "a".repeat(90),
    mathResult: "m".repeat(160),
  };
  const calls = provider.mock.callCount();
  const direct = await post("/turn", boundary);
  assert.equal(direct.status, 200);
  assert.equal((await readResponse(direct, TakeTurnResponse)).sceneTitle, scene.sceneTitle);
  const prepared = await post("/prepare", { ...boundary, kind: "turn" });
  assert.equal(prepared.status, 200);
  const { pendingId } = await readResponse(prepared, PrepareGameStepResponse);
  const resolved = await post("/resolve", { pendingId });
  assert.equal(resolved.status, 200);
  const step = await readResponse(resolved, ResolvePreparedGameStepResponse);
  assert.equal(step.kind, "turn");
  assert.equal(step.data.sceneTitle, scene.sceneTitle);
  assert.equal(provider.mock.callCount(), calls + 2);
});
