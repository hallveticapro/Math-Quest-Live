import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { createServer, type IncomingHttpHeaders, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { after, before, mock, test } from "node:test";
import { inspect, promisify } from "node:util";
import express from "express";
import { StartGameResponse } from "@workspace/api-zod";
import { readResponse } from "./readResponse.js";
import type {} from "pino-http";

const syntheticKey = "sk-test-local-provider-contract";
const privateDiagnostic = "PRIVATE_PROVIDER_DIAGNOSTIC";
const png = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aX1sAAAAASUVORK5CYII=",
  "base64",
);
const scene = {
  sceneTitle: "The Lantern Platform",
  storyText:
    "Astra and a friendly robin carry a bright lantern toward a red train.",
  storySummary: "Astra and the robin found the lantern platform.",
  choices: [
    { id: "A", label: "Follow the lantern" },
    { id: "B", label: "Ask the robin" },
    { id: "C", label: "Look at the map" },
  ],
  safetyRating: "kid_safe",
};
type ProviderMode =
  | "success"
  | "denied"
  | "unavailable"
  | "invalid-story"
  | "invalid-image";
type ProviderRequest = {
  path: string;
  headers: IncomingHttpHeaders;
  body: Record<string, unknown>;
};
let mode: ProviderMode = "success";
const received: ProviderRequest[] = [];
const providerApp = express();
providerApp.use(express.json());
providerApp.use((req, res, next) => {
  received.push({ path: req.path, headers: req.headers, body: req.body });
  if (mode === "denied" || mode === "unavailable") {
    res.status(mode === "denied" ? 401 : 503).json({
      error: {
        message: `${privateDiagnostic} ${syntheticKey}`,
        type: "invalid_api_key",
      },
    });
    return;
  }
  next();
});
providerApp.post("/v1/chat/completions", (_req, res) => {
  res.json({
    id: "chatcmpl_local_contract",
    object: "chat.completion",
    created: 0,
    model: "gpt-4.1-mini",
    choices: [
      {
        index: 0,
        finish_reason: "stop",
        message: {
          role: "assistant",
          content:
            mode === "invalid-story"
              ? `<script>${privateDiagnostic}</script>`
              : JSON.stringify({
                  ...scene,
                  debug: privateDiagnostic,
                  apiKey: syntheticKey,
                }),
          refusal: null,
        },
      },
    ],
  });
});
providerApp.post("/v1/images/generations", (_req, res) => {
  res.json({
    created: 0,
    data:
      mode === "invalid-image"
        ? [{ url: "https://outside.invalid/provider-image" }]
        : [{ b64_json: png.toString("base64") }],
  });
});
const providerServer = createServer(providerApp);
const logged: string[] = [];
function record(...args: unknown[]) {
  logged.push(inspect(args));
}
const gameApp = express();
gameApp.use(express.json());
gameApp.use((req, _res, next) => {
  Object.assign(req, { log: { error: record, warn: record } });
  next();
});
const gameServer = createServer(gameApp);
let gameOrigin = "";
let providerOrigin = "";

async function listen(server: Server) {
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  return `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
}

before(async () => {
  providerOrigin = await listen(providerServer);
  gameOrigin = await listen(gameServer);
  process.env.OPENAI_API_KEY = syntheticKey;
  process.env.OPENAI_BASE_URL = `${providerOrigin}/v1`;
  process.env.OPENAI_MODEL = "gpt-4.1-mini";
  process.env.OPENAI_ORG_ID = "";
  process.env.OPENAI_PROJECT_ID = "";
  process.env.ENABLE_IMAGE_GENERATION = "true";
  process.env.IMAGE_PROVIDER = "openai";
  process.env.IMAGE_MODE = "cover_outro";
  process.env.IMAGE_MODEL = "gpt-image-1-mini";
  process.env.IMAGE_QUALITY = "medium";
  process.env.IMAGE_SIZE = "1024x1024";
  process.env.IMAGE_TIMEOUT_MS = "1000";
  process.env.LOG_LEVEL = "silent";
  process.env.MAX_EPISODE_PLANS = "100";
  const localFetch = globalThis.fetch;
  mock.method(
    globalThis,
    "fetch",
    (input: string | URL | Request, init?: RequestInit) => {
      const url = new URL(input instanceof Request ? input.url : input);
      assert.ok(
        url.origin === gameOrigin || url.origin === providerOrigin,
        `The provider contract test attempted a request outside its isolated servers: ${url.origin}`,
      );
      return localFetch(input, init);
    },
  );
  const { default: gameRouter } =
    await import("../src/routes/game/gameRoutes.js");
  const { default: imageRouter } =
    await import("../src/routes/images/imageRoutes.js");
  gameApp.use("/api/game", gameRouter);
  gameApp.use("/api/images", imageRouter);
});

after(async () => {
  for (const server of [gameServer, providerServer]) {
    server.closeAllConnections();
    await new Promise<void>((resolve, reject) => {
      server.close((error) => (error ? reject(error) : resolve()));
    });
  }
  mock.restoreAll();
});

async function start(adventureSeed: "Winter Lights" | "Christmas Express") {
  const response = await fetch(`${gameOrigin}/api/game/start`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      hero: {
        name: "Astra",
        pronouns: "she/her",
        ancestry: "Human",
        className: "Wizard",
      },
      difficulty: "Easy",
      adventureSeed,
      maxTurns: 8,
    }),
  });
  assert.equal(response.status, 200);
  return readResponse(response, StartGameResponse);
}

function assertPlayable(body: Awaited<ReturnType<typeof start>>) {
  assert.equal(body.safetyRating, "kid_safe");
  assert.ok(body.episodeId);
  assert.match(body.episodeId, /^episode_/);
  assert.ok(body.sceneTitle.length > 0);
  assert.ok(body.storyText.length > 0);
  assert.deepEqual(
    body.choices.map((choice: { id: string }) => choice.id),
    ["A", "B", "C"],
  );
  assert.equal(
    new Set(body.choices.map((choice: { label: string }) => choice.label)).size,
    3,
  );
  const serialized = JSON.stringify(body);
  assert.ok(!serialized.includes(syntheticKey));
  assert.ok(!serialized.includes(privateDiagnostic));
  for (const request of received) {
    const messages = request.body.messages;
    if (Array.isArray(messages)) {
      for (const message of messages)
        assert.ok(!serialized.includes(message.content));
    }
  }
}

test("the real SDK sends the supported story and image contracts and returns a retrievable local PNG", async () => {
  mode = "success";
  received.length = 0;
  const body = await start("Christmas Express");
  assertPlayable(body);
  assert.equal(body.sceneTitle, scene.sceneTitle);
  assert.equal(body.storyText, scene.storyText);
  assert.equal(received.length, 2);
  const [storyRequest, imageRequest] = received;
  for (const request of received) {
    assert.equal(request.headers.authorization, `Bearer ${syntheticKey}`);
    assert.match(String(request.headers["content-type"]), /application\/json/);
  }
  assert.equal(storyRequest.path, "/v1/chat/completions");
  assert.equal(storyRequest.body.model, "gpt-4.1-mini");
  assert.equal(storyRequest.body.max_completion_tokens, 1024);
  assert.deepEqual(storyRequest.body.response_format, { type: "json_object" });
  const messages = storyRequest.body.messages as {
    role: string;
    content: string;
  }[];
  assert.equal(messages.length, 1);
  assert.equal(messages[0].role, "user");
  assert.match(messages[0].content, /Christmas Express/);
  assert.equal(imageRequest.path, "/v1/images/generations");
  assert.deepEqual(
    Object.fromEntries(
      Object.entries(imageRequest.body).filter(([key]) => key !== "prompt"),
    ),
    {
      model: "gpt-image-1-mini",
      n: 1,
      size: "1024x1024",
      quality: "medium",
      output_format: "png",
      moderation: "auto",
    },
  );
  assert.match(String(imageRequest.body.prompt), /Astra/);
  assert.ok(body.image?.status === "ready");
  assert.match(body.image.url, /^\/api\/images\/img_/);
  const image = await fetch(`${gameOrigin}${body.image.url}`);
  assert.equal(image.status, 200);
  assert.match(image.headers.get("content-type") ?? "", /image\/png/);
  assert.deepEqual(Buffer.from(await image.arrayBuffer()), png);
});

for (const failedMode of ["denied", "unavailable", "invalid-story"] as const) {
  for (const adventure of ["Winter Lights", "Christmas Express"] as const) {
    test(`${adventure} stays playable when the provider returns ${failedMode}`, async () => {
      mode = failedMode;
      logged.length = 0;
      received.length = 0;
      const body = await start(adventure);
      assertPlayable(body);
      assert.notEqual(body.sceneTitle, scene.sceneTitle);
      assert.match(
        `${body.sceneTitle} ${body.storyText}`,
        adventure === "Winter Lights"
          ? /fox|chime|aurora/i
          : /train|robin|station/i,
      );
      assert.ok(logged.length > 0);
      assert.ok(
        logged.every(
          (entry) =>
            !entry.includes(privateDiagnostic) && !entry.includes(syntheticKey),
        ),
      );
      assert.equal(received.length, 1);
      assert.equal(received[0].path, "/v1/chat/completions");
    });
  }
}

test("an image URL without PNG bytes leaves the SDK story playable and never fetches the remote image", async () => {
  mode = "invalid-image";
  received.length = 0;
  const body = await start("Winter Lights");
  assertPlayable(body);
  assert.equal(body.sceneTitle, scene.sceneTitle);
  assert.equal(received.length, 2);
  assert.ok(body.image === undefined || body.image.status === "failed");
});

async function checkBuiltInOpening(key: string) {
  const appUrl = new URL("../src/app.ts", import.meta.url).href;
  const code = `
    import assert from "node:assert/strict";
    const originalFetch = globalThis.fetch;
    let origin = "";
    let externalRequests = 0;
    globalThis.fetch = (input, init) => {
      const url = new URL(input instanceof Request ? input.url : input);
      if (url.origin !== origin) externalRequests++;
      assert.equal(url.origin, origin);
      return originalFetch(input, init);
    };
    const { default: app } = await import(${JSON.stringify(appUrl)});
    const server = app.listen(0, "127.0.0.1");
    await new Promise(resolve => server.on("listening", resolve));
    origin = "http://127.0.0.1:" + server.address().port;
    try {
      const response = await fetch(origin + "/api/game/start", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ hero: { name: "Astra", pronouns: "she/her", ancestry: "Human", className: "Wizard" }, difficulty: "Easy", adventureSeed: "Winter Lights", maxTurns: 8 })
      });
      assert.equal(response.status, 200);
      const body = await response.json();
      assert.equal(externalRequests, 0);
      assert.equal(body.safetyRating, "kid_safe");
      assert.equal(body.choices.length, 3);
      assert.match(body.storyText, /fox|chime|aurora/i);
      assert.match(body.episodeId, /^episode_/);
    } finally {
      server.closeAllConnections();
      await new Promise(resolve => server.close(resolve));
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
    {
      env: {
        ...process.env,
        OPENAI_API_KEY: key,
        LOG_LEVEL: "silent",
        NODE_ENV: "production",
      },
      timeout: 10000,
    },
  );
  assert.equal(stdout, "");
  assert.equal(stderr, "");
}

for (const [setting, key] of [
  ["an empty key", ""],
  ["whitespace", "   "],
  ["the old example key", "your_openai_api_key_here"],
] as const) {
  test(`a seasonal opening skips the provider with ${setting}`, () =>
    checkBuiltInOpening(key),
  );
}
