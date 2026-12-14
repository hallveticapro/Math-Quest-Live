import assert from "node:assert/strict";
import { mkdtemp, mkdir, rm, writeFile } from "node:fs/promises";
import type { AddressInfo } from "node:net";
import os from "node:os";
import path from "node:path";
import { test } from "node:test";

process.env.NODE_ENV = "production";
process.env.LOG_LEVEL = "silent";
process.env.OPENAI_API_KEY = "";
process.env.ENABLE_IMAGE_GENERATION = "false";

for (const directoryMode of ["relative", "absolute"] as const) {
  test(`production serves the SPA with ${directoryMode} STATIC_DIR and hidden ancestors`, async () => {
    const fixture = await mkdtemp(path.join(os.tmpdir(), ".mathquest-static-"));
    const staticDir = path.join(fixture, ".checkout", "public");
    await mkdir(path.join(staticDir, "assets"), { recursive: true });
    await writeFile(
      path.join(staticDir, "index.html"),
      "<!doctype html><title>Quest fixture</title>",
    );
    await writeFile(
      path.join(staticDir, "assets", "index-Ab3dEf9_.js"),
      "window.questFixture = true;",
    );
    await writeFile(
      path.join(staticDir, "assets", "runtime.js"),
      "window.runtimeFixture = true;",
    );
    await writeFile(
      path.join(staticDir, "favicon.svg"),
      '<svg xmlns="http://www.w3.org/2000/svg" />',
    );
    await writeFile(
      path.join(staticDir, ".env"),
      "TEST_ONLY_SECRET=do-not-serve",
    );
    process.env.STATIC_DIR =
      directoryMode === "absolute"
        ? staticDir
        : path.relative(process.cwd(), staticDir);
    const appModule = "../src/app.js";
    const { default: app } = await import(
      `${appModule}?static-${directoryMode}`
    );
    const server = app.listen(0, "127.0.0.1");
    await new Promise<void>((resolve) => server.once("listening", resolve));
    const origin = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
    try {
      for (const route of ["/", "/quest/chapter/2", "/index.html"]) {
        const response = await fetch(`${origin}${route}`);
        assert.equal(response.status, 200, route);
        assert.equal(
          await response.text(),
          "<!doctype html><title>Quest fixture</title>",
          route,
        );
        assert.equal(response.headers.get("cache-control"), "no-cache", route);
        assert.equal(response.headers.get("x-content-type-options"), "nosniff");
        assert.equal(
          response.headers.get("referrer-policy"),
          "strict-origin-when-cross-origin",
        );
        assert.equal(response.headers.get("x-powered-by"), null);
        const policy = response.headers.get("content-security-policy")?.split("; ");
        assert.ok(policy?.includes("default-src 'self'"));
        assert.ok(policy?.includes("script-src 'self'"));
        assert.ok(policy?.includes("object-src 'none'"));
        assert.ok(policy?.includes("base-uri 'none'"));
        assert.equal(response.headers.get("permissions-policy"), "camera=(), microphone=(), geolocation=()");
      }
      const asset = await fetch(`${origin}/assets/index-Ab3dEf9_.js`);
      assert.equal(asset.status, 200);
      assert.equal(await asset.text(), "window.questFixture = true;");
      assert.match(asset.headers.get("content-type") ?? "", /javascript/);
      assert.equal(
        asset.headers.get("cache-control"),
        "public, max-age=31536000, immutable",
      );
      const unversionedAsset = await fetch(`${origin}/assets/runtime.js`);
      assert.equal(unversionedAsset.status, 200);
      assert.equal(unversionedAsset.headers.get("cache-control"), "no-cache");
      const favicon = await fetch(`${origin}/favicon.svg`);
      assert.equal(favicon.status, 200);
      assert.equal(favicon.headers.get("cache-control"), "no-cache");
      const head = await fetch(origin, { method: "HEAD" });
      assert.equal(head.status, 200);
      assert.equal(head.headers.get("cache-control"), "no-cache");
      assert.equal(await head.text(), "");
      for (const route of [
        "/api/does-not-exist",
        "/api",
        "/.env",
        "/%2eenv",
        "/assets/.env",
      ]) {
        const response = await fetch(`${origin}${route}`);
        assert.equal(response.status, 404, route);
        assert.doesNotMatch(
          await response.text(),
          /Quest fixture|TEST_ONLY_SECRET/,
          route,
        );
      }
    } finally {
      server.closeAllConnections();
      await new Promise<void>((resolve, reject) =>
        server.close((error?: Error) => (error ? reject(error) : resolve())),
      );
      await rm(fixture, { recursive: true, force: true });
      delete process.env.STATIC_DIR;
    }
  });
}
