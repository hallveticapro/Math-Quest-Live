import assert from "node:assert/strict";
import { mkdtemp, mkdir, rm, symlink, writeFile } from "node:fs/promises";
import { request } from "node:http";
import {
  brotliCompressSync,
  brotliDecompressSync,
  gzipSync,
  gunzipSync,
} from "node:zlib";
import type { AddressInfo } from "node:net";
import os from "node:os";
import path from "node:path";
import { test } from "node:test";

process.env.NODE_ENV = "production";
process.env.LOG_LEVEL = "silent";
process.env.OPENAI_API_KEY = "";
process.env.ENABLE_IMAGE_GENERATION = "false";

function rawRequest(
  url: string,
  headers: Record<string, string> = {},
  method = "GET",
) {
  return new Promise<{
    status: number;
    headers: import("node:http").IncomingHttpHeaders;
    body: Buffer;
  }>((resolve, reject) => {
    const req = request(url, { headers, method }, (res) => {
      const chunks: Buffer[] = [];
      res.on("data", (chunk: Buffer) => chunks.push(chunk));
      res.on("end", () =>
        resolve({
          status: res.statusCode!,
          headers: res.headers,
          body: Buffer.concat(chunks),
        }),
      );
      res.on("error", reject);
    });
    req.on("error", reject);
    req.end();
  });
}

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
    const script = "window.questFixture = true;";
    const stylesheet = ".quest { color: purple; }";
    for (const [name, source] of [
      ["index-Ab3dEf9_.js", script],
      ["quest-Ab3dEf9_.css", stylesheet],
    ]) {
      await writeFile(
        path.join(staticDir, "assets", `${name}.br`),
        brotliCompressSync(source),
      );
      await writeFile(
        path.join(staticDir, "assets", `${name}.gz`),
        gzipSync(source),
      );
    }
    await writeFile(
      path.join(staticDir, "assets", "quest-Ab3dEf9_.css"),
      stylesheet,
    );
    await writeFile(path.join(staticDir, "assets", "gzip-only.js"), script);
    await writeFile(
      path.join(staticDir, "assets", "gzip-only.js.gz"),
      gzipSync(script),
    );
    await writeFile(
      path.join(staticDir, "assets", "orphan.js.br"),
      brotliCompressSync("orphan"),
    );
    await writeFile(path.join(staticDir, "assets", "linked.js"), script);
    await writeFile(
      path.join(fixture, "outside.br"),
      brotliCompressSync("outside"),
    );
    await symlink(
      path.join(fixture, "outside.br"),
      path.join(staticDir, "assets", "linked.js.br"),
    );
    await writeFile(path.join(staticDir, "assets", ".hidden.js"), "hidden");
    await writeFile(
      path.join(staticDir, "assets", ".hidden.js.br"),
      brotliCompressSync("hidden"),
    );
    await writeFile(
      path.join(staticDir, "assets", "music-Ab3dEf9_.mp3"),
      "test audio",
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
        const policy = response.headers
          .get("content-security-policy")
          ?.split("; ");
        assert.ok(policy?.includes("default-src 'self'"));
        assert.ok(policy?.includes("script-src 'self'"));
        assert.ok(policy?.includes("object-src 'none'"));
        assert.ok(policy?.includes("base-uri 'none'"));
        assert.equal(
          response.headers.get("permissions-policy"),
          "camera=(), microphone=(), geolocation=()",
        );
      }
      const asset = await fetch(`${origin}/assets/index-Ab3dEf9_.js`);
      assert.equal(asset.status, 200);
      assert.equal(await asset.text(), "window.questFixture = true;");
      assert.match(asset.headers.get("content-type") ?? "", /javascript/);
      assert.equal(
        asset.headers.get("cache-control"),
        "public, max-age=31536000, immutable",
      );
      const assetUrl = `${origin}/assets/index-Ab3dEf9_.js`;
      for (const [accept, expected, decode] of [
        ["br, gzip", "br", brotliDecompressSync],
        ["gzip;q=1, br;q=0.5", "gzip", gunzipSync],
        ["br;q=0, gzip", "gzip", gunzipSync],
        ["gzip;q=0, br", "br", brotliDecompressSync],
      ] as const) {
        const response = await rawRequest(assetUrl, {
          "Accept-Encoding": accept,
        });
        assert.equal(response.status, 200);
        assert.equal(response.headers["content-encoding"], expected, accept);
        assert.equal(decode(response.body).toString(), script);
        assert.equal(
          Number(response.headers["content-length"]),
          response.body.length,
        );
        assert.match(response.headers["content-type"] ?? "", /javascript/);
        assert.match(response.headers.vary ?? "", /Accept-Encoding/i);
        assert.equal(
          response.headers["cache-control"],
          "public, max-age=31536000, immutable",
        );
        assert.match(
          String(response.headers["content-security-policy"] ?? ""),
          /script-src 'self'/,
        );
        const conditional = await rawRequest(assetUrl, {
          "Accept-Encoding": accept,
          "If-None-Match": response.headers.etag!,
        });
        assert.equal(conditional.status, 304);
        assert.equal(conditional.body.length, 0);
        assert.match(conditional.headers.vary ?? "", /Accept-Encoding/i);
        const head = await rawRequest(
          assetUrl,
          { "Accept-Encoding": accept },
          "HEAD",
        );
        assert.equal(head.status, 200);
        assert.equal(head.headers["content-encoding"], expected);
        assert.equal(
          head.headers["content-length"],
          response.headers["content-length"],
        );
        assert.equal(head.body.length, 0);
      }
      for (const accept of [
        undefined,
        "identity",
        "br;q=0, gzip;q=0",
        "identity;q=1, br;q=0.5, gzip;q=0.5",
      ]) {
        const response = await rawRequest(
          assetUrl,
          accept ? { "Accept-Encoding": accept } : {},
        );
        assert.equal(response.status, 200);
        assert.equal(response.headers["content-encoding"], undefined);
        assert.equal(response.body.toString(), script);
        assert.match(response.headers.vary ?? "", /Accept-Encoding/i);
      }
      const unacceptable = await rawRequest(assetUrl, {
        "Accept-Encoding": "br;q=0, gzip;q=0, identity;q=0",
      });
      assert.equal(unacceptable.status, 406);
      const css = await rawRequest(
        `${origin}/assets/quest-Ab3dEf9_.css?version=1`,
        { "Accept-Encoding": "br" },
      );
      assert.match(css.headers["content-type"] ?? "", /text\/css/);
      assert.equal(brotliDecompressSync(css.body).toString(), stylesheet);
      const gzipOnly = await rawRequest(`${origin}/assets/gzip-only.js`, {
        "Accept-Encoding": "br, gzip",
      });
      assert.equal(gzipOnly.headers["content-encoding"], "gzip");
      assert.equal(gunzipSync(gzipOnly.body).toString(), script);
      assert.equal(gzipOnly.headers["cache-control"], "no-cache");
      for (const route of ["runtime.js", "linked.js"]) {
        const response = await rawRequest(`${origin}/assets/${route}`, {
          "Accept-Encoding": "br, gzip",
        });
        assert.equal(response.status, 200);
        assert.equal(response.headers["content-encoding"], undefined);
        assert.match(response.body.toString(), /Fixture = true/);
      }
      const orphan = await rawRequest(`${origin}/assets/orphan.js`, {
        "Accept-Encoding": "br",
      });
      assert.equal(orphan.headers["content-encoding"], undefined);
      assert.match(orphan.body.toString(), /Quest fixture/);
      const media = await rawRequest(`${origin}/assets/music-Ab3dEf9_.mp3`, {
        "Accept-Encoding": "br, gzip",
        Range: "bytes=0-3",
      });
      assert.equal(media.status, 206);
      assert.equal(media.headers["content-encoding"], undefined);
      assert.equal(media.headers["content-range"], "bytes 0-3/10");
      assert.equal(media.body.toString(), "test");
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
        "/assets/.hidden.js",
        "/assets/%2ehidden.js",
        "/assets/%2e%2e/.env",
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
