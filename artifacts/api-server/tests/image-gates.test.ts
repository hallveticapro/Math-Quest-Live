import assert from "node:assert/strict";
import { createServer, request, type IncomingHttpHeaders } from "node:http";
import type { AddressInfo } from "node:net";
import { setImmediate as nextTurn } from "node:timers/promises";
import { after, afterEach, before, beforeEach, mock, test } from "node:test";
import express from "express";
import type {} from "pino-http";
import type { ImagesResponse } from "openai/resources/images";
import type { ImageRequestContext } from "../src/images/imageTypes.js";

process.env.OPENAI_API_KEY = "isolated-image-test-key";
process.env.LOG_LEVEL = "silent";
process.env.MAX_IMAGE_JOBS = "3";
process.env.MAX_STORED_IMAGES = "2";

const { openai } = await import("../src/lib/openaiClient.js");
assert.ok(openai);

const scene = {
  sceneTitle: "The Lantern Garden",
  storyText:
    "A friendly owl opens the garden gate. Three paths lead to the missing lantern.",
  choices: [
    { id: "A", label: "Follow the path" },
    { id: "B", label: "Ask the owl" },
    { id: "C", label: "Read the map" },
  ],
  storySummary: "The hero has reached the lantern garden.",
  safetyRating: "kid_safe",
};
const ending = {
  endingTitle: "The Garden Glows",
  endingText:
    "The hero returns the lantern. The friendly owl thanks everyone who helped.",
  badge: "Garden Helper",
  safetyRating: "kid_safe",
};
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
const png = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aX1sAAAAASUVORK5CYII=",
  "base64",
);

type HeldImage = {
  signal?: AbortSignal | null;
  succeed: (bytes?: Buffer) => void;
  fail: () => void;
  resolveEmpty: () => void;
};
let imageStarted: ((image: HeldImage) => void) | undefined;
let responseBody: typeof scene | typeof ending = scene;
const storyProvider = mock.method(
  openai.chat.completions,
  "create",
  async () => ({
    choices: [{ message: { content: JSON.stringify(responseBody) } }],
  }),
);
const imageProvider = mock.method(
  openai.images,
  "generate",
  (_params: unknown, options?: { signal?: AbortSignal | null }) => {
    const signal = imageStarted;
    imageStarted = undefined;
    assert.ok(
      signal,
      "Every image request must be explicitly expected by this test",
    );
    return new Promise<ImagesResponse>((resolve, reject) => {
      signal({
        signal: options?.signal,
        succeed: (bytes = png) =>
          resolve({
            created: 0,
            data: [{ b64_json: bytes.toString("base64") }],
          }),
        fail: () => reject(new Error("isolated image provider failure")),
        resolveEmpty: () => resolve({ created: 0, data: [] }),
      });
    });
  },
);

const { default: gameRouter } =
  await import("../src/routes/game/gameRoutes.js");
const { default: imageRouter } =
  await import("../src/routes/images/imageRoutes.js");
const { maybeGenerateSceneImage, requestSceneImage, getImageJobStatus } =
  await import("../src/images/imageService.js");
const app = express();
app.use(express.json());
app.use((req, _res, next) => {
  Object.assign(req, { log: { error() {}, warn() {} } });
  next();
});
app.use("/api/game", gameRouter);
app.use("/api/images", imageRouter);
const server = createServer(app);
let port = 0;
let scenario = 0;

before(async () => {
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  port = (server.address() as AddressInfo).port;
});
beforeEach(() => {
  process.env.ENABLE_IMAGE_GENERATION = "true";
  process.env.IMAGE_PROVIDER = "openai";
  process.env.IMAGE_MODE = "cover_outro";
  process.env.IMAGE_TIMEOUT_MS = "45000";
  responseBody = scene;
  imageStarted = undefined;
  scenario += 1;
  mock.timers.enable({
    apis: ["setTimeout", "Date"],
    now: new Date(2026, 0, scenario),
  });
});
afterEach(() => {
  mock.timers.reset();
  assert.equal(
    imageStarted,
    undefined,
    "The expected provider request was never made",
  );
});
after(async () => {
  mock.restoreAll();
  server.closeAllConnections();
  await new Promise<void>((resolve, reject) =>
    server.close((error) => (error ? reject(error) : resolve())),
  );
});

function expectImage() {
  assert.equal(imageStarted, undefined);
  return new Promise<HeldImage>((resolve) => {
    imageStarted = resolve;
  });
}

function http(path: string, body?: object) {
  let settled = false;
  const promise = new Promise<{
    status: number;
    headers: IncomingHttpHeaders;
    buffer: Buffer;
    json: () => ReturnType<typeof JSON.parse>;
  }>((resolve, reject) => {
    const req = request(
      {
        host: "127.0.0.1",
        port,
        path,
        method: body ? "POST" : "GET",
        agent: false,
        headers: body ? { "Content-Type": "application/json" } : {},
      },
      (res) => {
        const chunks: Buffer[] = [];
        res.on("data", (chunk) => chunks.push(Buffer.from(chunk)));
        res.on("end", () => {
          const buffer = Buffer.concat(chunks);
          settled = true;
          resolve({
            status: res.statusCode ?? 0,
            headers: res.headers,
            buffer,
            json: () => JSON.parse(buffer.toString("utf8")),
          });
        });
      },
    );
    req.on("error", reject);
    req.end(body ? JSON.stringify(body) : undefined);
  });
  return {
    promise,
    get settled() {
      return settled;
    },
  };
}

function gate(kind: "intro" | "ending") {
  responseBody = kind === "ending" ? ending : scene;
  return kind === "intro"
    ? http("/api/game/start", common)
    : http("/api/game/ending", {
        ...common,
        turn: 8,
        mathSolved: 8,
        storySummary: scene.storySummary,
      });
}

async function advance(ms: number) {
  mock.timers.tick(ms);
  await nextTurn();
  await nextTurn();
}

for (const kind of ["intro", "ending"] as const) {
  test(`${kind} keeps waiting beyond 30 seconds and accepts the last result before the configured deadline`, async () => {
    process.env.IMAGE_TIMEOUT_MS = "120000";
    const started = expectImage();
    const response = gate(kind);
    const provider = await started;
    await advance(30001);
    assert.equal(response.settled, false);
    await advance(89998);
    assert.equal(response.settled, false);
    provider.succeed();
    const ready = await response.promise;
    assert.equal(ready.status, 200);
    assert.equal(ready.json().image.status, "ready");
    const image = await http(ready.json().image.url).promise;
    assert.equal(image.status, 200);
    assert.equal(image.headers["content-type"], "image/png");
    assert.equal(image.headers["x-content-type-options"], "nosniff");
    assert.deepEqual(image.buffer, png);
  });

  test(`${kind} returns usable story text exactly at its configured image timeout`, async () => {
    process.env.IMAGE_TIMEOUT_MS = "1000";
    const started = expectImage();
    const response = gate(kind);
    const provider = await started;
    await advance(999);
    assert.equal(response.settled, false);
    await advance(1);
    const result = await response.promise;
    assert.equal(result.status, 200);
    assert.equal(result.json().image, undefined);
    assert.equal(
      result.json()[kind === "intro" ? "storyText" : "endingText"],
      kind === "intro" ? scene.storyText : ending.endingText,
    );
    provider.succeed();
    await advance(1);
    assert.equal(result.json().image, undefined);
  });

  test(`${kind} continues after an image provider rejection`, async () => {
    const started = expectImage();
    const response = gate(kind);
    const provider = await started;
    provider.fail();
    const result = await response.promise;
    assert.equal(result.status, 200);
    assert.equal(result.json().image, undefined);
    assert.equal(
      result.json()[kind === "intro" ? "sceneTitle" : "endingTitle"],
      kind === "intro" ? scene.sceneTitle : ending.endingTitle,
    );
  });
}

test("regular story text returns while its image is pending and the public status route serves the eventual image", async () => {
  process.env.IMAGE_MODE = "every_scene";
  const started = expectImage();
  const response = http("/api/game/turn", {
    ...common,
    turn: 2,
    storySummary: scene.storySummary,
    chosenAction: "Follow the path",
    mathResult: "Solved a math challenge.",
  });
  const provider = await started;
  const chapter = await response.promise;
  assert.equal(chapter.status, 200);
  assert.equal(chapter.json().storyText, scene.storyText);
  const pending = chapter.json().image;
  assert.equal(pending.status, "pending");
  const poll = await http(pending.statusUrl).promise;
  assert.equal(poll.json().status, "pending");
  assert.equal(poll.headers["cache-control"], "private, no-store");
  provider.succeed();
  await advance(1);
  const ready = (await http(pending.statusUrl).promise).json();
  assert.equal(ready.status, "ready");
  assert.deepEqual((await http(ready.url).promise).buffer, png);
});

test("disabled images, off mode and unsupported providers return usable chapters without calling the image provider", async () => {
  const beforeCalls = imageProvider.mock.callCount();
  for (const config of [
    {
      ENABLE_IMAGE_GENERATION: "false",
      IMAGE_PROVIDER: "openai",
      IMAGE_MODE: "cover_outro",
    },
    {
      ENABLE_IMAGE_GENERATION: "true",
      IMAGE_PROVIDER: "openai",
      IMAGE_MODE: "off",
    },
    {
      ENABLE_IMAGE_GENERATION: "true",
      IMAGE_PROVIDER: "unsupported",
      IMAGE_MODE: "cover_outro",
    },
  ]) {
    Object.assign(process.env, config);
    for (const kind of ["intro", "ending"] as const) {
      const response = await gate(kind).promise;
      assert.equal(response.status, 200);
      assert.equal(response.json().image, undefined);
      assert.equal(
        response.json()[kind === "intro" ? "sceneTitle" : "endingTitle"],
        kind === "intro" ? scene.sceneTitle : ending.endingTitle,
      );
    }
  }
  assert.equal(imageProvider.mock.callCount(), beforeCalls);
  assert.ok(storyProvider.mock.callCount() > 0);
});

function imageRequest() {
  const context: ImageRequestContext = {
    kind: "intro",
    ...common,
    sceneTitle: `Deadline recovery ${scenario}`,
    storyText: scene.storyText,
  };
  return { context, maxTurns: 8, isIntro: true };
}

test("an expired blocking request releases its key and a late provider completion cannot replace the retry", async () => {
  process.env.IMAGE_TIMEOUT_MS = "1000";
  const input = imageRequest();
  const firstStarted = expectImage();
  const first = maybeGenerateSceneImage(input);
  const oldProvider = await firstStarted;
  await advance(1000);
  assert.equal((await first)?.status, "failed");
  const retryStarted = expectImage();
  const retry = maybeGenerateSceneImage(input);
  const provider = await retryStarted;
  oldProvider.succeed();
  await advance(1);
  provider.succeed();
  assert.equal((await retry)?.status, "ready");
});

test("an empty provider result settles a pending image as failed without blocking future chapters", async () => {
  process.env.IMAGE_MODE = "every_scene";
  const input = imageRequest();
  const started = expectImage();
  const pending = requestSceneImage(input);
  assert.equal(pending?.status, "pending");
  if (pending?.status !== "pending") assert.fail("Expected a pending image");
  const provider = await started;
  provider.resolveEmpty();
  await advance(0);
  assert.equal((await getImageJobStatus(pending.imageId))?.status, "failed");
  const nextStarted = expectImage();
  const next = maybeGenerateSceneImage({
    ...input,
    context: { ...input.context, sceneTitle: "The next optional illustration" },
  });
  (await nextStarted).succeed();
  assert.equal((await next)?.status, "ready");
  await advance(45 * 60 * 1000);
  assert.equal(await getImageJobStatus(pending.imageId), undefined);
});

test("a stalled background image reaches failure at the configured deadline and ignores late completion", async () => {
  process.env.IMAGE_MODE = "every_scene";
  process.env.IMAGE_TIMEOUT_MS = "1000";
  const started = expectImage();
  const pending = requestSceneImage(imageRequest());
  if (pending?.status !== "pending") assert.fail("Expected a pending image");
  const provider = await started;
  const status = getImageJobStatus(pending.imageId);
  await advance(999);
  assert.equal((await status)?.status, "pending");
  await advance(1);
  assert.equal((await getImageJobStatus(pending.imageId))?.status, "failed");
  provider.succeed();
  await advance(1);
  assert.equal((await getImageJobStatus(pending.imageId))?.status, "failed");
});

for (const mode of ["blocking", "background"] as const) {
  test(`${mode} requests cancel transport at the deadline even if the provider never settles`, async () => {
    process.env.IMAGE_TIMEOUT_MS = "1000";
    const started = expectImage();
    const request =
      mode === "blocking"
        ? maybeGenerateSceneImage(imageRequest())
        : requestSceneImage(imageRequest());
    const provider = await started;
    await advance(999);
    assert.equal(provider.signal?.aborted, false);
    await advance(1);
    assert.equal(provider.signal?.aborted, true);
    const result = await request;
    const final =
      result?.status === "pending"
        ? await getImageJobStatus(result.imageId)
        : result;
    assert.equal(final?.status, "failed");
  });
}

test("different chapters and decisions with a shared title cannot borrow each other's illustration", async () => {
  const input = imageRequest();
  const pending = [];
  for (const [summary, action] of [
    ["A fox plays in the snow.", "Join the fox"],
    ["A fox plays in the snow.", "Call the owl"],
    ["A fox reads a map.", "Call the owl"],
  ]) {
    const request = {
      ...input,
      context: {
        ...input.context,
        storySummary: summary,
        chosenAction: action,
      },
    };
    const started = expectImage();
    const result = requestSceneImage(request);
    assert.equal(result?.status, "pending");
    assert.deepEqual(requestSceneImage(request), result);
    pending.push(result);
    assert.equal(new Set(pending.map((x) => x.imageId)).size, pending.length);
    (await started).succeed();
    await advance(1);
  }
});

test("a ready status never advertises an illustration after its bytes are evicted", async () => {
  const first = imageRequest();
  const started = expectImage();
  const job = requestSceneImage(first);
  if (job?.status !== "pending") assert.fail("Expected a pending illustration");
  (await started).succeed();
  await advance(1);
  const stored = await getImageJobStatus(job.imageId);
  if (stored?.status !== "ready") assert.fail("Expected a ready illustration");
  for (const sceneTitle of ["The river", "The orchard"]) {
    const waiting = expectImage();
    const result = maybeGenerateSceneImage({
      ...first,
      context: { ...first.context, sceneTitle },
    });
    (await waiting).succeed();
    assert.equal((await result)?.status, "ready");
    await advance(1);
  }
  assert.equal((await http(stored.url).promise).status, 404);
  assert.equal((await http(job.statusUrl).promise).status, 404);
  const waiting = expectImage();
  assert.equal(requestSceneImage(first)?.status, "pending");
  (await waiting).succeed();
  await advance(1);
});

test("blocking requests share capacity with background work and release it after completion", async () => {
  const input = imageRequest();
  const calls = imageProvider.mock.callCount();
  const active = [];
  for (const title of ["The valley", "The pond", "The meadow"]) {
    const started = expectImage();
    const request = {
      ...input,
      context: { ...input.context, sceneTitle: title },
    };
    const result =
      title === "The valley"
        ? requestSceneImage(request)
        : maybeGenerateSceneImage(request);
    active.push({ result, provider: await started });
  }
  assert.equal((await maybeGenerateSceneImage(input))?.status, "failed");
  assert.equal(imageProvider.mock.callCount(), calls + 3);
  for (const { provider, result } of active) {
    provider.succeed();
    await result;
  }
  await advance(1);
  const started = expectImage();
  const result = maybeGenerateSceneImage(input);
  (await started).succeed();
  assert.equal((await result)?.status, "ready");
});

test("the provider cannot publish arbitrary bytes as a PNG", async () => {
  const started = expectImage();
  const result = maybeGenerateSceneImage(imageRequest());
  (await started).succeed(Buffer.from("not a PNG"));
  assert.equal((await result)?.status, "failed");
});
