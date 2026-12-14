import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { parseEnv } from "node:util";

test("copying the example environment keeps the proxy, container and built-in stories usable", async () => {
  const example = parseEnv(readFileSync(new URL("../../../../.env.example", import.meta.url), "utf8"));
  assert.ok(!example.OPENAI_API_KEY);
  assert.equal(example.ENABLE_IMAGE_GENERATION, "false");
  assert.equal(example.STATIC_DIR, undefined);

  delete process.env.API_PROXY_TARGET;
  delete process.env.PORT;
  Object.assign(process.env, example);
  const { default: config } = await import("../../vite.config.ts");
  const proxy = config.server?.proxy?.["/api"];
  assert.ok(proxy && typeof proxy !== "string");
  const target = new URL(String(proxy.target));
  assert.equal(target.hostname, "localhost");
  assert.equal(target.port, example.PORT || "8080");
  assert.notEqual(config.server?.port, Number(target.port));
});
