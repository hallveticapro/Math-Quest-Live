import assert from "node:assert/strict";
import { afterEach, mock, test } from "node:test";
import type { NextFunction, Request, Response } from "express";
import { cleanupRateLimitBuckets, createRateLimit } from "../src/lib/rateLimit.js";

process.env.RATE_LIMIT_ENABLED = "true";
process.env.RATE_LIMIT_WINDOW_MS = "1000";
const limit = createRateLimit({ maxRequestsEnv: "TEST_MAX_REQUESTS", defaultMaxRequests: 2 });
let requestId = 0;

function request(ip: string, middleware = limit) {
  const state = { status: 200, next: false, retry: 0, error: "" };
  const response = {
    status(code: number) { state.status = code; return this; },
    setHeader(_name: string, value: number) { state.retry = value; return this; },
    json(body: { error: string }) { state.error = body.error; return this; },
  };
  middleware({ ip } as Request, response as unknown as Response, (() => { state.next = true; }) as NextFunction);
  return state;
}

afterEach(() => {
  mock.method(Date, "now", () => 8_000_000_000_000);
  for (let i = 0; i < 10; i += 1) cleanupRateLimitBuckets();
  mock.restoreAll();
  process.env.RATE_LIMIT_ENABLED = "true";
});

test("limits remain active until the exact reset deadline", () => {
  let now = 100_000;
  mock.method(Date, "now", () => now);
  const ip = `client_${requestId++}`;
  assert.equal(request(ip).next, true);
  assert.equal(request(ip).next, true);
  now += 999;
  assert.deepEqual(request(ip), { status: 429, next: false, retry: 1, error: "rate_limited" });
  now += 1;
  assert.equal(request(ip).next, true);
  assert.equal(request(ip).next, true);
  assert.equal(request(ip).status, 429);
});

test("incremental cleanup removes inactive expired clients with bounded work", () => {
  let now = 200_000;
  mock.method(Date, "now", () => now);
  for (let i = 0; i < 200; i += 1) request(`expired_${requestId++}`);
  assert.equal(cleanupRateLimitBuckets(), 0);
  now += 1000;
  let removed = 0;
  for (let i = 0; i < 6; i += 1) {
    const count = cleanupRateLimitBuckets();
    assert.ok(count <= 64);
    removed += count;
  }
  assert.equal(removed, 200);
  assert.equal(cleanupRateLimitBuckets(), 0);
});

test("cleanup keeps live clients and independent route budgets", () => {
  let now = 300_000;
  mock.method(Date, "now", () => now);
  const ip = `client_${requestId++}`;
  const other = createRateLimit({ maxRequestsEnv: "OTHER_TEST_MAX", defaultMaxRequests: 1 });
  request(ip);
  request(ip);
  now += 500;
  assert.equal(cleanupRateLimitBuckets(), 0);
  assert.equal(request(ip).status, 429);
  assert.equal(request(ip, other).next, true);
  assert.equal(request(ip, other).status, 429);
});

test("disabled protection does not consume the client budget", () => {
  const ip = `client_${requestId++}`;
  process.env.RATE_LIMIT_ENABLED = "false";
  for (let i = 0; i < 5; i += 1) assert.equal(request(ip).next, true);
  process.env.RATE_LIMIT_ENABLED = "true";
  assert.equal(request(ip).next, true);
  assert.equal(request(ip).next, true);
  assert.equal(request(ip).status, 429);
});

test("a sub-millisecond window cannot silently disable request limits", () => {
  const ip = `client_${requestId++}`;
  process.env.RATE_LIMIT_WINDOW_MS = "0.5";
  try {
    assert.equal(request(ip).next, true);
    assert.equal(request(ip).next, true);
    assert.equal(request(ip).status, 429);
  } finally {
    process.env.RATE_LIMIT_WINDOW_MS = "1000";
  }
});

test("blank or unrecognized switches retain the default protection", () => {
  for (const setting of [undefined, "", " ", "on", "1", "TRUE ", "tru", "flase", "disabled?"]) {
    if (setting === undefined) delete process.env.RATE_LIMIT_ENABLED;
    else process.env.RATE_LIMIT_ENABLED = setting;
    const ip = `client_${requestId++}`;
    assert.equal(request(ip).next, true);
    assert.equal(request(ip).next, true);
    assert.equal(request(ip).status, 429, JSON.stringify(setting));
  }
});

test("explicit negative settings still opt out", () => {
  for (const setting of ["false", " FALSE ", "off", "No", "0"]) {
    process.env.RATE_LIMIT_ENABLED = setting;
    const ip = `client_${requestId++}`;
    for (let i = 0; i < 4; i++) assert.equal(request(ip).next, true);
  }
});
