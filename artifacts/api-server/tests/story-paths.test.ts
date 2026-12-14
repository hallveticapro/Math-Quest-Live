import assert from "node:assert/strict";
import { createServer } from "node:http";
import { after, afterEach, before, mock, test } from "node:test";
import type { AddressInfo } from "node:net";
import express from "express";
import { GetEndingResponse, TakeTurnResponse, PrepareGameStepResponse, ResolvePreparedGameStepResponse } from "@workspace/api-zod";
import { readResponse } from "./readResponse.js";
import type {} from "pino-http";

process.env.OPENAI_API_KEY = "isolated-test-key";
process.env.ENABLE_IMAGE_GENERATION = "false";

const { openai } = await import("../src/lib/openaiClient.js");
assert.ok(openai);
let generate: (prompt: string) => string = () => { throw new Error("isolated provider failure"); };
const prompts: string[] = [];
mock.method(openai.chat.completions, "create", async (body: { messages: Array<{ content: string }> }) => {
  const prompt = body.messages[0].content;
  prompts.push(prompt);
  return { choices: [{ message: { content: generate(prompt) } }] };
});
const { default: router } = await import("../src/routes/game/gameRoutes.js");
const { createEpisodePlan } = await import("../src/routes/game/storyPrompt.js");
const { buildGenreFallbackScene, buildGenreFallbackEnding, FALLBACK_SCENE, FALLBACK_ENDING } = await import("@workspace/quest-stories");
const app = express();
app.use(express.json());
app.use((req, _res, next) => {
  Object.assign(req, { log: { error() {}, warn() {} } });
  next();
});
app.use(router);
const server = createServer(app);
let url: string;
const originalRandom = Math.random;

before(async () => {
  await new Promise<void>(resolve => { server.listen(0, "127.0.0.1", resolve); });
  url = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});
afterEach(() => { Math.random = originalRandom; prompts.length = 0; });
after(async () => {
  server.closeAllConnections();
  await new Promise<void>((resolve, reject) => server.close(error => error ? reject(error) : resolve()));
  mock.restoreAll();
});

const common = {
  hero: { name: "Astra", pronouns: "she/her", ancestry: "Human", className: "Wizard" },
  difficulty: "Easy", adventureSeed: "Fantasy", maxTurns: 8,
  turn: 2, storySummary: "The lantern leads to the garden.", storyHistory: "The hero found the lantern.",
  chosenAction: "Follow the bright path", mathResult: "The student solved the challenge.", mathSolved: 8,
};
async function post<T>(path: string, body: object, schema: { parse(value: unknown): T }) {
  const response = await fetch(url + path, {
    method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body),
  });
  assert.equal(response.status, 200);
  return readResponse(response, schema);
}
async function step(kind: "turn" | "ending", prepared: boolean) {
  if (!prepared) return kind === "ending"
    ? post("/ending", common, GetEndingResponse)
    : post("/turn", common, TakeTurnResponse);
  const handle = await post("/prepare", { ...common, kind }, PrepareGameStepResponse);
  const result = await post("/resolve", { pendingId: handle.pendingId }, ResolvePreparedGameStepResponse);
  assert.equal(result.kind, kind);
  assert.equal(result.turn, common.turn);
  return result.data;
}

for (const kind of ["turn", "ending"] as const) {
  for (const prepared of [false, true]) {
    test(`${prepared ? "prepared" : "direct"} ${kind} preserves its chosen episode if the provider fails`, async () => {
      Math.random = () => 0;
      const plan = createEpisodePlan(common);
      const expected = kind === "ending"
        ? buildGenreFallbackEnding(plan, common.hero.name, common.chosenAction)
        : buildGenreFallbackScene(plan, { ...common, heroName: common.hero.name });
      generate = () => {
        Math.random = () => 0.99999;
        throw new Error("isolated provider failure");
      };
      assert.deepEqual(await step(kind, prepared), expected);
      assert.ok(prompts[0].includes(plan.opening.setting));
    });
  }
  test(`${kind} accepts the same safe provider payload in both paths`, async () => {
    const payload = kind === "ending" ? FALLBACK_ENDING : FALLBACK_SCENE;
    generate = () => JSON.stringify({ ...payload, unexpected: "discarded" });
    Math.random = () => 0;
    const direct = await step(kind, false);
    const prepared = await step(kind, true);
    assert.deepEqual(direct, payload);
    assert.deepEqual(prepared, payload);
    assert.ok(prompts.every(prompt => prompt.includes(common.storyHistory)));
    if (kind === "ending") assert.ok(prompts.every(prompt => prompt.includes(`The hero chose to ${common.chosenAction}.`)));
    else assert.ok(prompts.every(prompt => prompt.includes(`The student chose: "${common.chosenAction}"`)));
  });
}
