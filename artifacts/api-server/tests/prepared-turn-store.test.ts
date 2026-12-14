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
  return store.createPendingTurn({ clientKey, episodeId, generate });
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
    if (accepted.ok) assert.deepEqual(await store.consumePendingTurn(accepted.pendingId), result);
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

test("tokens expire exactly at their deadline and release capacity", async () => {
  let now = 1_000_000;
  mock.method(Date, "now", () => now);
  const first = prepare("a", "episode_a");
  const second = prepare("a", "episode_b");
  assert.ok(first.ok && second.ok);
  now += 599_999;
  assert.equal(await store.consumePendingTurn(first.pendingId), result);
  now += 1;
  assert.equal(await store.consumePendingTurn(second.pendingId), undefined);
  assert.equal(prepare("a", "episode_b").ok, true);
});

test("claiming a pending turn reserves capacity until the first reader settles", async () => {
  let finish!: () => void;
  const pending = new Promise<void>(resolve => { finish = resolve; });
  const first = prepare("a", "episode_a", async () => {
    await pending;
    return result;
  });
  assert.ok(first.ok);
  const read = store.consumePendingTurn(first.pendingId);
  assert.equal(await store.consumePendingTurn(first.pendingId), undefined);
  assert.equal(prepare("b", "episode_a").ok, false);
  finish();
  assert.equal(await read, result);
  assert.equal(await store.consumePendingTurn(first.pendingId), undefined);
  assert.equal(prepare("b", "episode_a").ok, true);
});

test("a generator that fails before any reader arrives remains safe to consume once", async () => {
  const accepted = prepare("a", "episode_a", () => { throw new Error("test provider failed"); });
  assert.ok(accepted.ok);
  await new Promise<void>(resolve => { setImmediate(resolve); });
  await assert.rejects(store.consumePendingTurn(accepted.pendingId), /test provider failed/);
  assert.equal(await store.consumePendingTurn(accepted.pendingId), undefined);
  assert.equal(prepare("a", "episode_a").ok, true);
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
