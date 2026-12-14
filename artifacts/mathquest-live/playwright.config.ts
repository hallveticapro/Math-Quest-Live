import { fileURLToPath } from "node:url";
import { defineConfig, devices } from "@playwright/test";

const externalServer = process.env.PLAYWRIGHT_BASE_URL;
const baseURL = externalServer ?? "http://127.0.0.1:18569";

export default defineConfig({
  testDir: "./tests",
  testMatch: externalServer ? "**/*.spec.ts" : ["**/*.spec.ts", "**/*.journey.ts"],
  timeout: 120_000,
  workers: 1,
  expect: { timeout: 20_000 },
  use: {
    baseURL,
    trace: "retain-on-failure",
  },
  projects: [
    { name: "chromium", use: devices["Desktop Chrome"] },
    { name: "firefox", use: devices["Desktop Firefox"] },
    { name: "webkit", use: devices["Desktop Safari"] },
  ],
  webServer: externalServer ? undefined : {
    cwd: fileURLToPath(new URL("../..", import.meta.url)),
    command: "pnpm --filter @workspace/api-server --filter @workspace/mathquest-live run build && pnpm run start",
    env: {
      PORT: "18569",
      BIND_HOST: "127.0.0.1",
      NODE_ENV: "production",
      OPENAI_API_KEY: "",
      ENABLE_IMAGE_GENERATION: "false",
      STATIC_DIR: "artifacts/mathquest-live/dist/public",
    },
    url: baseURL,
    timeout: 120_000,
  },
});
