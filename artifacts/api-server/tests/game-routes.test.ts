import assert from "node:assert/strict";
import { EventEmitter } from "node:events";
import { createServer } from "node:http";
import { after, before, mock, test } from "node:test";
import express from "express";
import { PrepareGameStepResponse, ResolvePreparedGameStepResponse, StartGameResponse } from "@workspace/api-zod";
import { readResponse } from "./readResponse.js";
import type {} from "pino-http";
import type { AddressInfo } from "node:net";

process.env.OPENAI_API_KEY = "isolated-test-key";
process.env.ENABLE_IMAGE_GENERATION = "false";
process.env.MAX_PENDING_TURNS = "3";
process.env.MAX_PENDING_TURNS_PER_CLIENT = "2";
process.env.MAX_PENDING_TURNS_PER_EPISODE = "1";
process.env.MAX_EPISODE_PLANS = "2";

const { openai } = await import("../src/lib/openaiClient.js");
assert.ok(openai);
const provider = mock.method(openai.chat.completions, "create", async () => {
  throw new Error("isolated provider failure");
});
const { default: router } = await import("../src/routes/game/gameRoutes.js");
const store = await import("../src/routes/game/preparedTurnStore.js");
const app = express();
const requests = new EventEmitter();
app.use(express.json());
app.use((req, _res, next) => {
  Object.assign(req, { log: { error() {}, warn() {} } });
  next();
  if (req.path === "/resolve") requests.emit("resolve-attempt");
});
app.use(router);
const server = createServer(app);
let baseUrl = "";

before(async () => {
  await new Promise<void>((resolve) => { server.listen(0, "127.0.0.1", resolve); });
  baseUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});

after(async () => {
  server.closeAllConnections();
  await new Promise<void>((resolve, reject) => {
    server.close((error) => error ? reject(error) : resolve());
  });
  mock.restoreAll();
});

const common = {
  hero: { name: "Astra", pronouns: "she/her", ancestry: "Human", className: "Wizard" },
  difficulty: "Easy",
  adventureSeed: "Fantasy",
  maxTurns: 8,
};
const prepareBody = {
  ...common,
  kind: "turn",
  turn: 2,
  storySummary: "A safe adventure begins.",
  chosenAction: "Follow the bright path",
};

async function post(path: string, body: object) {
  return fetch(`${baseUrl}${path}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

test("failed starts retain one usable episode each without exhausting capacity early", async () => {
  const ids = new Set<string>();
  for (let i = 0; i < 2; i += 1) {
    const response = await post("/start", common);
    assert.equal(response.status, 200);
    const body = await readResponse(response, StartGameResponse);
    assert.ok(body.episodeId);
    assert.match(body.episodeId, /^episode_/);
    ids.add(body.episodeId);
    const plan = store.resolveEpisodePlan(common, body.episodeId);
    const { setting, objective, helpers, detail } = plan.opening;
    assert.deepEqual(body.bookOpening, { setting, objective, helpers, detail });
    assert.ok(body.storyText.includes(plan.opening.setting));
    assert.equal(body.choices.length, 3);
  }
  assert.equal(ids.size, 2);
  const calls = provider.mock.callCount();
  const response = await post("/start", common);
  assert.equal(response.status, 503);
  const failure = await response.json();
  assert.ok(failure && typeof failure === "object" && "error" in failure);
  assert.equal(failure.error, "capacity_reached");
  assert.equal(provider.mock.callCount(), calls);
});

test("client admission rejects preparation without invoking the provider", async () => {
  const calls = provider.mock.callCount();
  const pendingIds: string[] = [];
  for (let i = 0; i < 2; i += 1) {
    const response = await post("/prepare", prepareBody);
    assert.equal(response.status, 200);
    pendingIds.push((await readResponse(response, PrepareGameStepResponse)).pendingId);
  }
  assert.equal(provider.mock.callCount(), calls + 2);
  const rejected = await post("/prepare", prepareBody);
  assert.equal(rejected.status, 429);
  assert.equal(provider.mock.callCount(), calls + 2);
  for (const pendingId of pendingIds) {
    const response = await post("/resolve", { pendingId });
    assert.equal(response.status, 200);
    const body = await readResponse(response, ResolvePreparedGameStepResponse);
    assert.equal(body.kind, "turn");
    assert.equal(body.data.choices.length, 3);
    assert.equal((await post("/resolve", { pendingId })).status, 404);
  }
});

test("episode and global admission reject preparation without invoking the provider", async () => {
  const calls = provider.mock.callCount();
  const response = await post("/prepare", { ...prepareBody, episodeId: "episode_shared" });
  assert.equal(response.status, 200);
  const acceptedId = (await readResponse(response, PrepareGameStepResponse)).pendingId;
  const episodeRejected = await post("/prepare", { ...prepareBody, episodeId: "episode_shared" });
  assert.equal(episodeRejected.status, 429);
  assert.equal(provider.mock.callCount(), calls + 1);
  const otherClients = ["other_a", "other_b"].map(clientKey => store.createPendingTurn({
    clientKey, generate: async () => { throw new Error("isolated provider failure"); },
  }));
  for (const turn of otherClients) assert.ok(turn.ok);
  const globalRejected = await post("/prepare", prepareBody);
  assert.equal(globalRejected.status, 503);
  assert.equal(provider.mock.callCount(), calls + 1);
  await store.consumePendingTurn(acceptedId);
  for (const turn of otherClients) {
    assert.ok(turn.ok);
    await assert.rejects(store.consumePendingTurn(turn.pendingId), /isolated provider failure/);
  }
});

test("a prepared scene can be claimed by only one simultaneous reader", { timeout: 5000 }, async () => {
  let attempts = 0;
  const ready = new Promise<void>(complete => {
    requests.on("resolve-attempt", function record() {
      if (++attempts === 2) {
        requests.off("resolve-attempt", record);
        complete();
      }
    });
  });
  const accepted = store.createPendingTurn({
    clientKey: "isolated", episodeId: "episode_once",
    generate: async () => {
      await ready;
      return {
        kind: "ending", turn: 8,
        data: { endingTitle: "All aboard", endingText: "The train arrives safely.", badge: "Conductor", safetyRating: "kid_safe" },
      };
    },
  });
  assert.ok(accepted.ok);
  const read = () => post("/resolve", { pendingId: accepted.pendingId });
  const responses = await Promise.all([read(), read()]);
  assert.deepEqual(responses.map(response => response.status).sort(), [200, 404]);
  const resolved = await readResponse(responses.find(response => response.ok)!, ResolvePreparedGameStepResponse);
  assert.equal(resolved.kind, "ending");
  assert.equal(resolved.data.badge, "Conductor");
  assert.equal((await read()).status, 404);
});
