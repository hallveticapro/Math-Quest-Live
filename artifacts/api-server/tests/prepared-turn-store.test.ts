import assert from "node:assert/strict";
import { afterEach, mock, test } from "node:test";
import type { PreparedTurnResult } from "../src/routes/game/storyRouteTypes.js";

process.env.MAX_PENDING_TURNS = "3";
process.env.MAX_PENDING_TURNS_PER_CLIENT = "2";
process.env.MAX_PENDING_TURNS_PER_EPISODE = "1";
process.env.MAX_EPISODE_PLANS = "2";

const store = await import("../src/routes/game/preparedTurnStore.js");
const { createEpisodePlan } = await import("../src/routes/game/storyPrompt.js");
const result: PreparedTurnResult = {
  kind: "ending",
  turn: 8,
  data: { endingTitle: "Home again", endingText: "The hero returns safely.", badge: "Brave thinker", safetyRating: "kid_safe" },
};

function prepare(clientKey: string, episodeId?: string, generate = async () => result) {
  return store.createPendingTurn({ kind: "ending", turn: 8, clientKey, episodeId, generate });
}

afterEach(() => {
  mock.method(Date, "now", () => 8_000_000_000_000);
  store.cleanupPreparedStores();
  mock.restoreAll();
});

test("admission reserves capacity before starting generation and rejects extra work", async () => {
  const generate = mock.fn(async () => result);
  const first = prepare("a", undefined, generate);
  const second = prepare("b", undefined, generate);
  const third = prepare("c", undefined, generate);
  assert.equal(generate.mock.callCount(), 0);
  const rejected = prepare("d", undefined, generate);
  assert.equal(rejected.ok, false);
  if (!rejected.ok) assert.equal(rejected.status, 503);
  await Promise.resolve();
  assert.equal(generate.mock.callCount(), 3);
  for (const accepted of [first, second, third]) {
    assert.equal(accepted.ok, true);
    if (accepted.ok) assert.deepEqual(await store.getPendingTurn(accepted.pendingId)?.promise, result);
  }
});

test("client and episode limits reject work without running the generator", async () => {
  const generate = mock.fn(async () => result);
  assert.equal(prepare("a", "episode_a", generate).ok, true);
  assert.equal(prepare("b", "episode_a", generate).ok, false);
  assert.equal(prepare("a", "episode_b", generate).ok, true);
  const rejected = prepare("a", "episode_c", generate);
  assert.equal(rejected.ok, false);
  if (!rejected.ok) assert.equal(rejected.status, 429);
  await Promise.resolve();
  assert.equal(generate.mock.callCount(), 2);
});

test("tokens expire at their deadline and deletion immediately releases capacity", async () => {
  let now = 1_000_000;
  mock.method(Date, "now", () => now);
  const first = prepare("a", "episode_a");
  assert.equal(first.ok, true);
  if (!first.ok) return;
  const pending = store.getPendingTurn(first.pendingId);
  assert.ok(pending);
  now += 599_999;
  assert.equal(store.getPendingTurn(first.pendingId), pending);
  now += 1;
  assert.equal(store.getPendingTurn(first.pendingId), undefined);
  const next = prepare("a", "episode_a");
  assert.equal(next.ok, true);
  if (!next.ok) return;
  store.deletePendingTurn(next.pendingId);
  store.deletePendingTurn(next.pendingId);
  assert.equal(store.getPendingTurn(next.pendingId), undefined);
  assert.equal(prepare("a", "episode_a").ok, true);
});

test("a synchronous generator failure is observable through the accepted token", async () => {
  const accepted = prepare("a", undefined, () => { throw new Error("test provider failed"); });
  assert.equal(accepted.ok, true);
  if (!accepted.ok) return;
  const pending = store.getPendingTurn(accepted.pendingId);
  assert.ok(pending);
  await assert.rejects(pending.promise, /test provider failed/);
  store.deletePendingTurn(accepted.pendingId);
  assert.equal(store.getPendingTurn(accepted.pendingId), undefined);
});


test("episode expiry frees capacity while active plans refresh their lifetime", () => {
  let now = 1_000_000;
  mock.method(Date, "now", () => now);
  const input = {
    hero: { name: "Astra", pronouns: "she/her", ancestry: "Human", className: "Wizard" },
    difficulty: "Easy", adventureSeed: "Fantasy", maxTurns: 8,
  };
  const first = createEpisodePlan(input);
  const second = createEpisodePlan(input);
  const firstId = store.storeEpisodePlan(first);
  const secondId = store.storeEpisodePlan(second);
  assert.ok(firstId);
  assert.ok(secondId);
  assert.equal(store.storeEpisodePlan(createEpisodePlan(input)), null);
  now += 3 * 60 * 60 * 1000 - 1;
  assert.equal(store.resolveEpisodePlan(input, firstId), first);
  now += 1;
  store.cleanupPreparedStores();
  assert.equal(store.resolveEpisodePlan(input, firstId), first);
  assert.notEqual(store.resolveEpisodePlan(input, secondId), second);
  assert.ok(store.storeEpisodePlan(createEpisodePlan(input)));
  assert.equal(store.storeEpisodePlan(createEpisodePlan(input)), null);
});
