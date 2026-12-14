import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import type { AddressInfo } from "node:net";
import os from "node:os";
import path from "node:path";
import { after, before, mock, test } from "node:test";
import { setTimeout } from "node:timers/promises";
import { inspect, promisify } from "node:util";
import { gzipSync } from "node:zlib";

process.env.NODE_ENV = "production";
process.env.LOG_LEVEL = "silent";
process.env.OPENAI_API_KEY = "";
process.env.ENABLE_IMAGE_GENERATION = "false";

const privateText = "PRIVATE_SYNTHETIC_REQUEST_DETAIL";
const diagnostics: unknown[][] = [];
const consoleError = mock.method(console, "error", (...args: unknown[]) =>
  diagnostics.push(args),
);
const fixture = await mkdtemp(path.join(os.tmpdir(), "mathquest-api-errors-"));
await writeFile(
  path.join(fixture, "index.html"),
  "<!doctype html><title>Quest boundary fixture</title>",
);
process.env.STATIC_DIR = fixture;
const { default: app } = await import("../src/app.js");
const { HealthCheckResponse } = await import("@workspace/api-zod");
const server = app.listen(0, "127.0.0.1");
let origin = "";

before(async () => {
  if (!server.listening)
    await new Promise<void>((resolve) => server.once("listening", resolve));
  origin = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});
after(async () => {
  server.closeAllConnections();
  await new Promise<void>((resolve, reject) =>
    server.close((error) => (error ? reject(error) : resolve())),
  );
  consoleError.mock.restore();
  await rm(fixture, { recursive: true, force: true });
});

const compressedLargeBody = new Blob([
  new Uint8Array(gzipSync(JSON.stringify({ note: privateText.repeat(4000) }))),
]);

const badRequests: {
  label: string;
  body: string | Blob;
  headers: Record<string, string>;
  status: number;
  code: string;
}[] = [
  {
    label: "malformed JSON",
    body: `{"value":"${privateText}",}`,
    headers: { "content-type": "application/json" },
    status: 400,
    code: "invalid_request",
  },
  {
    label: "a JSON primitive",
    body: `"${privateText}"`,
    headers: { "content-type": "application/json" },
    status: 400,
    code: "invalid_request",
  },
  {
    label: "unsupported charset",
    body: privateText,
    headers: { "content-type": "application/json; charset=iso-8859-1" },
    status: 415,
    code: "unsupported_media_type",
  },
  {
    label: "unsupported encoding",
    body: privateText,
    headers: {
      "content-type": "application/json",
      "content-encoding": "quest-unknown",
    },
    status: 415,
    code: "unsupported_media_type",
  },
  {
    label: "a broken compressed body",
    body: privateText,
    headers: { "content-type": "application/json", "content-encoding": "gzip" },
    status: 400,
    code: "invalid_request",
  },
  {
    label: "an oversized JSON body",
    body: JSON.stringify({ note: privateText.repeat(4000) }),
    headers: { "content-type": "application/json" },
    status: 413,
    code: "request_too_large",
  },
  {
    label: "a compressed body beyond the decompressed limit",
    body: compressedLargeBody,
    headers: { "content-type": "application/json", "content-encoding": "gzip" },
    status: 413,
    code: "request_too_large",
  },
  {
    label: "an oversized form body",
    body: "note=" + privateText.repeat(4000),
    headers: { "content-type": "application/x-www-form-urlencoded" },
    status: 413,
    code: "request_too_large",
  },
];

for (const request of badRequests) {
  test(`${request.label} receives a bounded JSON error with the appropriate 4xx status`, async () => {
    const response = await fetch(
      `${origin}/api/game/start?note=${privateText}`,
      {
        method: "POST",
        headers: request.headers,
        body: request.body,
      },
    );
    const body = await response.text();
    assert.equal(response.status, request.status);
    assert.match(
      response.headers.get("content-type") ?? "",
      /^application\/json/,
    );
    assert.deepEqual(JSON.parse(body), { error: request.code });
    assert.ok(body.length < 100);
    assert.doesNotMatch(
      body,
      /PRIVATE_|SyntaxError|node_modules|stack|charset|quest-unknown/,
    );
    assert.equal(response.headers.get("x-content-type-options"), "nosniff");
    assert.equal(response.headers.get("cache-control"), "no-store");
  });
}

test("unknown API paths return JSON without reflecting the request path", async () => {
  for (const route of [
    "/api",
    `/api/${privateText}`,
    `/api/${privateText}?note=${privateText}`,
  ]) {
    const response = await fetch(origin + route);
    assert.equal(response.status, 404);
    assert.match(
      response.headers.get("content-type") ?? "",
      /^application\/json/,
    );
    assert.deepEqual(await response.json(), { error: "not_found" });
  }
});

test("an internal failure returns a generic 500 while successful API and SPA routes remain usable", async () => {
  const healthy = await fetch(`${origin}/api/healthz`);
  assert.equal(healthy.status, 200);
  assert.deepEqual(await healthy.json(), { status: "ok" });
  const failure = mock.method(HealthCheckResponse, "parse", () => {
    throw new Error(privateText);
  });
  try {
    const response = await fetch(`${origin}/api/healthz`);
    assert.equal(response.status, 500);
    assert.deepEqual(await response.json(), { error: "internal_server_error" });
  } finally {
    failure.mock.restore();
  }
  const invalidInput = await fetch(`${origin}/api/game/start`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: "{}",
  });
  assert.equal(invalidInput.status, 400);
  assert.deepEqual(await invalidInput.json(), {
    error: "Invalid request body",
  });
  for (const route of ["/quest/chapter/2", "/apiary"]) {
    const spa = await fetch(origin + route);
    assert.equal(spa.status, 200);
    assert.match(await spa.text(), /Quest boundary fixture/);
  }
});

test("failed requests do not pass bodies or internal diagnostics to Express console logging", async () => {
  await setTimeout(25);
  assert.equal(inspect(diagnostics).includes(privateText), false);
  assert.equal(diagnostics.length, 0);
});

test("production HTTP logs keep status without rejected bodies or internal exception details", async () => {
  const code = `
    import assert from "node:assert/strict";
    const { default: app } = await import(${JSON.stringify(new URL("../src/app.ts", import.meta.url).href)});
    const { HealthCheckResponse } = await import(${JSON.stringify(new URL("../../../lib/api-zod/src/index.ts", import.meta.url).href)});
    const { logger } = await import(${JSON.stringify(new URL("../src/lib/logger.ts", import.meta.url).href)});
    const server = app.listen(0, "127.0.0.1");
    await new Promise(resolve => server.once("listening", resolve));
    const root = "http://127.0.0.1:" + server.address().port;
    try {
      await fetch(root + "/api/healthz");
      const invalid = await fetch(root + "/api/game/start?note=${privateText}", {
        method: "POST", headers: { "content-type": "application/json" },
        body: '{"note":"${privateText}",}',
      });
      assert.equal(invalid.status, 400);
      HealthCheckResponse.parse = () => { throw new Error("${privateText}"); };
      const failure = await fetch(root + "/api/healthz");
      assert.equal(failure.status, 500);
      assert.deepEqual(await failure.json(), { error: "internal_server_error" });
    } finally {
      server.closeAllConnections();
      await new Promise(resolve => server.close(resolve));
      await new Promise(resolve => logger.flush(resolve));
    }
  `;
  const { stdout, stderr } = await promisify(execFile)(
    process.execPath,
    [
      ...process.execArgv.filter((arg) => arg !== "--test"),
      "--input-type=module",
      "-e",
      code,
    ],
    { env: { ...process.env, LOG_LEVEL: "info" }, timeout: 10000 },
  );
  assert.equal(stderr, "");
  assert.doesNotMatch(stdout, new RegExp(privateText));
  assert.match(stdout, /"status":500/);
  assert.match(stdout, /"statusCode":400/);
});
