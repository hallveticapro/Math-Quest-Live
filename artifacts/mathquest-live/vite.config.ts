import { defineConfig, type Plugin } from "vite";
import { promisify } from "node:util";
import { readFile, writeFile } from "node:fs/promises";
import { brotliCompress, constants, gzip } from "node:zlib";
import react from "@vitejs/plugin-react";
import path from "path";

function precompressedAssets(): Plugin {
  const compressBrotli = promisify(brotliCompress);
  const compressGzip = promisify(gzip);
  return {
    name: "precompressed-assets",
    apply: "build",
    async writeBundle(options, bundle) {
      if (!options.dir)
        throw new Error("Precompressed assets require an output directory");
      const outputDir = options.dir;
      await Promise.all(
        Object.values(bundle)
          .filter((asset) => /\.(?:js|css)$/.test(asset.fileName))
          .map(async (asset) => {
            const filePath = path.resolve(outputDir, asset.fileName);
            const source = await readFile(filePath);
            const [br, gz] = await Promise.all([
              compressBrotli(source, {
                params: { [constants.BROTLI_PARAM_QUALITY]: 10 },
              }),
              compressGzip(source, { level: 9 }),
            ]);
            await Promise.all([
              writeFile(`${filePath}.br`, br),
              writeFile(`${filePath}.gz`, gz),
            ]);
          }),
      );
    },
  };
}

const rawPort = process.env.FRONTEND_PORT ?? "18567";

const port = Number(rawPort);

if (!Number.isInteger(port) || port <= 0 || port > 65535) {
  throw new Error(`Invalid FRONTEND_PORT value: "${rawPort}"`);
}

const basePath = process.env.BASE_PATH ?? "/";
const apiProxyTarget = process.env.API_PROXY_TARGET || `http://localhost:${process.env.PORT || "8080"}`;
const host = process.env.HOST ?? "127.0.0.1";
const defaultAllowedHosts = ["localhost", "127.0.0.1", "::1", host];

function readAllowedHosts() {
  const raw = process.env.VITE_ALLOWED_HOSTS;
  if (!raw) return Array.from(new Set(defaultAllowedHosts));
  if (raw.trim() === "*") return true;
  return Array.from(
    new Set([
      ...defaultAllowedHosts,
      ...raw
        .split(",")
        .map((entry) => entry.trim())
        .filter(Boolean),
    ]),
  );
}

const allowedHosts = readAllowedHosts();

export default defineConfig({
  base: basePath,
  plugins: [react(), precompressedAssets()],
  resolve: {
    alias: {
      "@": path.resolve(import.meta.dirname, "src"),
    },
    dedupe: ["react", "react-dom"],
  },
  root: path.resolve(import.meta.dirname),
  build: {
    outDir: path.resolve(import.meta.dirname, "dist/public"),
    emptyOutDir: true,
    rollupOptions: {
      output: {
        manualChunks: {
          framework: ["react", "react-dom/client", "@radix-ui/react-dialog"],
          stories: ["@workspace/quest-stories"],
          math: [path.resolve(import.meta.dirname, "src/mathEngine.ts")],
        },
      },
    },
  },
  server: {
    port,
    strictPort: true,
    host,
    allowedHosts,
    proxy: {
      "/api": {
        target: apiProxyTarget,
        changeOrigin: true,
      },
    },
    fs: {
      strict: true,
    },
  },
  preview: {
    port,
    host,
    allowedHosts,
  },
});
