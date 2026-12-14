# MathQuest Live

## Overview

MathQuest Live is a choose-your-path math game for grades 3–5. Pick a hero, explore an illustrated world and solve a math problem to turn each page. All 26 worlds work without an API key. The game generates and checks the math in code, even when a teacher enables optional AI stories or images.

**Quick Start** lets you choose a story, level and length, then rolls a hero for you. **Begin Quest** opens the Chronicler, where you can choose your hero, world and colors. Use the arrow keys to move between options, Home or End to jump to either end of a list and Tab to reach navigation.

During a challenge, open **Story** to revisit your choice. You can ask for hints, listen to the question or try a different answer. At the end, open **Skills Practiced** to see what you worked on or **My Storybook** to read your chapters, choices and ending together.

Students choose from presets. There are no accounts, ads, analytics, rosters or saved student records. Refreshing the page clears the adventure, storybook, color scheme and audio preferences. Read the book before starting another quest.

Made for educators with love by Andrew Hall ❤️

- Support: [Buy Me a Coffee](https://buymeacoffee.com/hallveticapro)
- GitHub: [hallveticapro/math-quest-live](https://github.com/hallveticapro/math-quest-live)
- Threads: [@hallveticapro](https://www.threads.net/@hallveticapro)
- Instagram: [@hallveticapro](https://www.instagram.com/hallveticapro)
- TikTok: [@hallveticapro](https://www.tiktok.com/@hallveticapro)

© 2026 MathQuest Live

---

## Table of Contents

- [Quest Lengths](#quest-lengths)
- [Quest Genres](#quest-genres)
- [Winter Stories](#winter-stories)
- [Environment Variables](#environment-variables)
- [Local Development](#local-development)
- [Developer And Codex Notes](#developer-and-codex-notes)
- [Frontend Audio](#frontend-audio)
- [Challenge Levels And Florida B.E.S.T. Alignment](#challenge-levels-and-florida-best-alignment)
- [Optional AI Image Generation](#optional-ai-image-generation)
- [Production Build](#production-build)
- [Docker Local Testing](#docker-local-testing)
- [Unraid Deployment Notes](#unraid-deployment-notes)
- [Security Notes](#security-notes)

---

## Quest Lengths

Quest length is measured by successful math-gated story chapters, not setup, intro text, wrong-answer retries, or the ending screen. Each counted chapter requires one correctly solved math challenge before the story advances.

- `Quick Quest` - 8 math-gated chapters.
- `Standard Quest` - 12 math-gated chapters.
- `Full Quest` - 16 math-gated chapters.

The Math Challenges bar counts correct answers. Wrong answers, hints and reopening a page leave the count unchanged.

## Quest Genres

Choose a world in the Chronicler or select **Surprise Me!** to draw from the 24 classic worlds. The game uses that choice for the opening, later chapters, illustrations and ending. Both seasonal worlds require an explicit choice.

Current genre options include fantasy, space adventure, mystery, pirate adventure, jungle adventure, underwater adventure, sky islands, clockwork/invention, ancient ruins, friendly-spooky mystery, tiny world, magical school, snack escape, crystal caverns, clockwork city, jungle ruins, undersea kingdom, moon base mystery, enchanted library, candy kingdom, dinosaur valley, miniature backyard quest, rainbow railway, and pop band quest. Friendly-spooky content is kept playful and non-horror.

## Winter Stories

Open **Quick Start** or choose a world in the Chronicler. Both stories are available all year at every level and length. From November through February, **Winter Stories** on the title screen opens Quick Start with Winter Lights selected. You can switch to Christmas Express there.

| Adventure | The built-in story | Badge |
| --- | --- | --- |
| Winter Lights | Listen with a fox, tune the village ice chimes and teach the northern lights a song. This winter story has no holiday theme. | Aurora Conductor |
| Christmas Express | Ride with a robin conductor, collect handmade ornaments and help neighbors light their Christmas tree. | Christmas Star Keeper |

Each story has its own illustrations, score and finishing music. A Quick Quest reaches the ending in eight chapters. Longer quests add encounters along the way. Each choice changes what happens on the next page.

## Environment Variables

You can run the game with no environment file. To enable optional services or change server settings, configure the following variables on the server.

- `OPENAI_API_KEY` enables server-side OpenAI stories. Generated images also require `ENABLE_IMAGE_GENERATION=true` and an enabled image mode. Leave the key blank for the built-in stories and art. Never add a key to frontend code or commit it.

- `BIND_HOST` controls the listening interface. Leave it unset for container publishing. Set it to `127.0.0.1` to listen only on IPv4 loopback.
- `OPENAI_MODEL` - Story model used by the backend. Defaults to `gpt-4.1-mini`.
- `STORY_TIMEOUT_MS` - Maximum time the backend waits for AI story text before returning safe fallback content. Defaults to `30000`.
- `RATE_LIMIT_ENABLED` - Request limits are on by default for routes that can incur provider costs. Only an explicit `false`, `0`, `no` or `off` disables them. Blank values and typos keep limits on.
- `RATE_LIMIT_WINDOW_MS` - Rate-limit window length. Defaults to `60000`.
- `RATE_LIMIT_MAX_REQUESTS` - Maximum game/story API requests per window. Defaults to `60`.
- `IMAGE_RATE_LIMIT_MAX_REQUESTS` - Maximum image-status polling requests per window. Defaults to `20`.
- `CORS_ORIGIN` - Allowed CORS origin for the API. Defaults to `*`, which is suitable for local/private testing. Public deployments should set this to the exact frontend origin.
- `TRUST_PROXY` - Express trust-proxy setting for deployments behind a reverse proxy. Defaults to `false`. Use `1`, `true`, or a trusted proxy subnet/string only when your proxy setup requires it.
- `MAX_PENDING_TURNS` - Maximum number of in-memory prepared story turns. Defaults to `120`.
- `MAX_PENDING_TURNS_PER_CLIENT` - Maximum pending prepared story turns per client IP bucket. Defaults to `4`.
- `MAX_PENDING_TURNS_PER_EPISODE` - Maximum pending prepared story turns per episode id. Defaults to `2`.
- `MAX_EPISODE_PLANS` - Maximum number of temporary in-memory episode plans. Defaults to `300`.
- `MAX_IMAGE_JOBS` - Maximum number of temporary in-memory image generation jobs. Defaults to `120`.
- `MAX_STORED_IMAGES` - Maximum number of temporary generated images kept in memory. Defaults to `120`; oldest images are pruned when capacity is reached.
- `PORT` - Express port. Defaults to `3000` in production and `8080` during development.
- `NODE_ENV` - Use `production` for Docker/Unraid production serving.
- `STATIC_DIR` - Directory containing the built frontend files. Docker sets this to `/app/public`.
- `FRONTEND_PORT` - Vite dev server port. Defaults to `18567`.
- `HOST` - Vite dev server host. Defaults to `127.0.0.1`.
- `VITE_ALLOWED_HOSTS` - Optional comma-separated hostnames allowed by the Vite dev/preview server. Defaults to `localhost`, `127.0.0.1`, `::1`, and the configured `HOST`. Set to `*` only for deliberate tunnel/LAN testing.
- `BASE_PATH` - Vite base path. Defaults to `/`.
- `API_PROXY_TARGET` - Override the Vite development proxy for `/api`. It follows `PORT` and defaults to `http://localhost:8080`.
- `ENABLE_IMAGE_GENERATION` - Enables backend-only generated illustrations when set to `true`. Defaults to `false`.
- `IMAGE_MODE` - Image generation mode. Valid values are `off`, `cover`, `cover_outro`, `milestones`, and `every_scene`. Defaults to `cover_outro`.
- `IMAGE_PROVIDER` - Image provider. Defaults to `openai`. Unsupported providers log a warning and disable images.
- `IMAGE_MODEL` - Image model. Defaults to `gpt-image-1-mini`.
- `IMAGE_QUALITY` - Image quality. Valid values are `low`, `medium`, and `high`. Defaults to `medium`.
- `IMAGE_SIZE` - Generated image size. Defaults to `1024x1024`.
- `IMAGE_STYLE` - Image prompt style. Defaults to `cartoon-fantasy`.
- `IMAGE_TIMEOUT_MS` - Maximum time backend image jobs will wait before giving up. Defaults to `30000`; intro/cover and ending/outro scene responses wait for their images up to this timeout. Docker Compose defaults to `45000` when you do not supply a value. The sample file sets `30000`.
- `IMAGE_STORAGE_MODE` - Temporary image storage mode. Currently `memory`.

## Local Development

Use Node.js 22.13+ or 24 and the pnpm release pinned in `package.json`. Run these commands from the workspace root.

```sh
pnpm install --frozen-lockfile
npm run dev
```

Open [localhost:18567](http://localhost:18567). The root dev command loads a local `.env` if one exists. For custom settings, copy `.env.example` to `.env` only if you have no existing file. Exported variables take precedence. Keep `.env` private.

Run each side separately if needed:

```sh
pnpm --filter @workspace/api-server run dev
pnpm --filter @workspace/mathquest-live run dev
```

The frontend calls relative `/api` routes. During local Vite development, `/api` is proxied to the backend.

## Developer And Codex Notes

The repo-level agent guide is `AGENTS.md`. Start there for the current project map, commands, constraints, generated files, and task completion checks.

Planning and standards-reference Markdown files live in the root `references/` directory. Put future planning/reference `.md` files there instead of under `artifacts/`.

Common verification commands:

```sh
npm run build
npm run validate:math
npm run validate:images
npm run validate:quest-starts
npm run test:unit
npm run test:smoke
```

Targeted checks:

```sh
pnpm --filter @workspace/mathquest-live run typecheck
pnpm --filter @workspace/api-server run typecheck
pnpm --filter @workspace/api-spec run codegen
```

`npm test` runs both the Node tests and the Chromium journeys. For a first run, install the browser with `pnpm exec playwright install chromium`. The default suite builds the app and starts a temporary production server on loopback with no provider key and image generation disabled. Supplying `PLAYWRIGHT_BASE_URL` skips the local server and runs the smaller set of `.spec.ts` checks against that target. Only use disposable test environments.

For all three engines, run `pnpm exec playwright install --with-deps` once, then `npm run test:browsers`. To target one engine, use `npm run test:browsers -- --project=firefox` or `--project=webkit`. On headless Linux, Firefox playback checks need a running audio service with a real or virtual output.

Generated API files live in `lib/api-client-react/src/generated/` and `lib/api-zod/src/generated/`. If `lib/api-spec/openapi.yaml` changes, regenerate those clients with:

```sh
pnpm --filter @workspace/api-spec run codegen
```

See the [regression map and local measurements](references/VERIFICATION.md), [asset credits](references/ASSETS.md) and [improvement log](references/IMPROVEMENTS.tsv).

## Frontend Audio

Use the speaker button to mute before starting. Quest Settings has separate music and effects controls. Fresh sessions start with music at 50% and effects at 65%. Music begins after a user gesture when the browser permits playback. The seasonal scores play first in their worlds, then the general playlist shuffles.

Where the browser supports the Web Speech API, use **Read Story**, **Read Math**, **Read Hint** or **Read Page**. Music and sound effects soften during narration. Changing pages or leaving the activity stops speech. The game sends no text to an application speech service. Voice availability and processing depend on the browser and device.

Put general MP3s in `artifacts/mathquest-live/src/assets/music/`. To associate a track with a seasonal world, use its exact name in the `seasonal/` subfolder. Vite discovers tracks at build time. See [asset notes and audio levels](references/ASSETS.md).

## Challenge Levels And Florida B.E.S.T. Alignment

Students choose a challenge level, not a grade level. The student-facing labels map to Florida B.E.S.T. Mathematics content bands in code:

- `Adventurer` maps to Grade 3 Florida B.E.S.T. math skills.
- `Hero` maps to Grade 4 Florida B.E.S.T. math skills.
- `Champion` maps to Grade 5 Florida B.E.S.T. math skills.
- `Legend` uses advanced Grade 5 Florida B.E.S.T. skills and does not jump into middle school standards.

The standards map lives in `artifacts/mathquest-live/src/math/floridaBestMath.ts`. It defines each difficulty band, grade band, benchmark codes, conservative benchmark descriptions, skill labels, allowed generators, and verification metadata. These labels are intended to support classroom practice and alignment transparency. They do not claim exhaustive coverage of every benchmark in a grade.

Math problems include Florida B.E.S.T. benchmark metadata for internal alignment and transparency. Current benchmark metadata has been cross-checked against user-provided CPALMS course-export PDFs for Grades 3-5. Some generators intentionally cover a focused subset of a benchmark, and a few generator/benchmark pairings are marked for review before formal standards reporting. Benchmark descriptions are intentionally conservative and should be verified against CPALMS/FDOE before public release, formal standards reporting, or commercial standards claims.

All math problems are generated by app code in `artifacts/mathquest-live/src/mathEngine.ts`. The AI does not generate, solve, or validate math problems. Each generated problem includes metadata for internal validation and future debug views:

```ts
{
  difficulty: "Easy", // internal key used by the math engine
  gradeBand: 3,
  standardsSystem: "Florida B.E.S.T. Mathematics",
  benchmark: "MA.3.AR.1.2",
  benchmarkDescription: "Practice one- and two-step whole-number word problems involving multiplication within Grade 3 limits.",
  officialBenchmark: "Solve one- and two-step real-world problems involving any of four operations with whole numbers.",
  verificationStatus: "verified_from_provided_source",
  skill: "multiplication within 100",
  skillId: "g3_multiplication_equal_groups",
  problemType: "g3MultiplicationFacts",
  signature: "Easy|MA.3.AR.1.2|g3_multiplication_equal_groups|..."
}
```

MathQuest tracks generated problem signatures in memory during each quest to avoid repeated questions within a session. The signature ignores answer choice order, so the same problem with shuffled answers still counts as a repeat. This tracking resets when a new quest starts, when Play Again starts a fresh run, or when the page refreshes.

Run the lightweight math validator:

```sh
npm run validate:math
```

The validator samples all four difficulty levels and checks that every generated problem has benchmark metadata, verification metadata, a difficulty, a grade band, a signature, four unique answer choices, the correct answer in the choices, and no duplicate signatures within the sample batch.

## Public Deployment Cost Protection

MathQuest Live includes simple, portable, in-memory rate protection for AI-cost routes. It does not add accounts, analytics, a database, or saved student tracking. For public deployments, keep `RATE_LIMIT_ENABLED=true` and tune:

```text
RATE_LIMIT_WINDOW_MS=60000
RATE_LIMIT_MAX_REQUESTS=60
IMAGE_RATE_LIMIT_MAX_REQUESTS=20
MAX_PENDING_TURNS=120
MAX_PENDING_TURNS_PER_CLIENT=4
MAX_PENDING_TURNS_PER_EPISODE=2
MAX_EPISODE_PLANS=300
MAX_IMAGE_JOBS=120
MAX_STORED_IMAGES=120
```

The API reports rate and pending limits with `429`. A full temporary store can return `503` or skip optional art. The browser switches to its built-in story for the rest of a quest on a rate limit or after a failed direct recovery request. If a page is taking a long time, **Use built-in story** becomes available after nine seconds. The student keeps the current hero, solved count and choices. A fresh load still requires the app to be reachable. Images that have not loaded may be unavailable without a connection.

For public deployments set `CORS_ORIGIN` to the exact frontend origin. Configure `TRUST_PROXY` for the actual reverse proxy path so clients cannot choose their own rate-limit identity. Limits and temporary stores are local to each server process.

## Optional AI Image Generation

Generated illustrations are backend-only and off by default. Set `ENABLE_IMAGE_GENERATION=true` to allow the Express server to request temporary OpenAI images. The frontend never receives the OpenAI API key.

The default mode is:

```text
IMAGE_MODE=cover_outro
IMAGE_PROVIDER=openai
IMAGE_MODEL=gpt-image-1-mini
IMAGE_QUALITY=medium
IMAGE_STYLE=cartoon-fantasy
```

Image modes:

- `off` - Never generate images.
- `cover` - Generate only the intro/cover image.
- `cover_outro` - Generate only the intro/cover and ending/outro images.
- `milestones` - Generate intro, every second story turn, and ending images.
- `every_scene` - Attempt an image for each generated scene and ending.

Images can increase cost and latency. `every_scene` should be used cautiously. Cover and outro images wait up to `IMAGE_TIMEOUT_MS` to finish before those scenes appear; regular in-story images stay non-blocking, so story text returns first and eligible images appear later if they finish in time. Image generation failure, rate limits, timeouts, or unsupported providers do not stop gameplay; the app continues with built-in artwork, story text and the math challenge.

After the intro, the app starts preparing the next scene as soon as the student chooses an action. The student solves the required math challenge while the backend generates the next story text and any eligible image. The prepared scene is only revealed after a correct math answer, so the math gate remains required.

Generated images are stored temporarily in server memory and are disposable. They are not written to permanent storage and are lost when the server restarts or when the image expires. No student freeform input is used in image prompts. Prompts use controlled game metadata and generic style language such as cartoon fantasy/storybook; they avoid living artists, studios, brands, and franchise-specific styles.

Run the lightweight image-mode validator:

```sh
npm run validate:images
```

Manual image checks:

- `ENABLE_IMAGE_GENERATION=false`: the game should show built-in illustrations without requesting generated art.
- `ENABLE_IMAGE_GENERATION=true` and `IMAGE_MODE=cover`: intro image only.
- `ENABLE_IMAGE_GENERATION=true` and `IMAGE_MODE=cover_outro`: intro and ending images only.
- `ENABLE_IMAGE_GENERATION=true` and `IMAGE_MODE=milestones`: intro, every second story turn, and ending images.
- `ENABLE_IMAGE_GENERATION=true` and `IMAGE_MODE=every_scene`: images attempted for each scene.
- Invalid `IMAGE_PROVIDER`: server logs a warning and gameplay continues with built-in art.
- Provider failure or timeout: gameplay continues without showing technical errors to students.
- Confirm `OPENAI_API_KEY` appears only in backend environment configuration, not frontend code.

## Production Build

Build everything:

```sh
npm run build
```

Start Express after building. The production command uses the process environment. Export custom server settings first.

```sh
npm start
```

Production Express serves:

- `/api/*` from the backend routes.
- Built frontend static files from `artifacts/mathquest-live/dist/public` by default when started from the repo root.
- `index.html` fallback for non-API routes so client-side routing can work.

The server negotiates Brotli or gzip for precompressed bundles, sets immutable caching for fingerprinted assets, revalidates public files and keeps API responses out of shared caches.

## Docker Local Testing

Compose runs the built-in game without a key. It also reads optional settings from a local `.env`.

```sh
docker compose up --build
```

The app will be available at:

```text
http://localhost:3000
```

Equivalent Docker commands:

```sh
docker build -t mathquest-live .
docker run --rm -p 127.0.0.1:3000:3000 mathquest-live
```

## GitHub Actions Image Build

`.github/workflows/verify.yml` runs on pull requests and before each Docker publication. It checks the frozen install, generated API clients, types, math, illustrations, story openings, unit tests and Chromium journeys. Only the Docker job in `.github/workflows/docker-publish.yml` can write packages. It requires verification to pass.

Pushing to `main` builds and publishes a Docker image to GitHub Container Registry.

Pushing a semantic version tag publishes versioned tags:

```sh
git tag v1.0.0
git push origin v1.0.0
```

Images are published to GHCR using this format:

```text
ghcr.io/YOUR_GITHUB_USERNAME_OR_ORG/YOUR_REPO_NAME:latest
```

The workflow also publishes git SHA tags and semantic version tags when applicable.

GitHub package visibility may need to be set to public if you want Unraid to pull without authentication. If the package is private, Unraid must authenticate to GHCR with a GitHub token that has package read permissions.

## Unraid Deployment Notes

In Unraid:

1. Go to the Docker tab.
2. Select Add Container.
3. Set Repository/image to:

```text
ghcr.io/YOUR_GITHUB_USERNAME_OR_ORG/YOUR_REPO_NAME:latest
```

4. Set Network Type to `Bridge` for most setups.
5. Add a port mapping:
   - Host port: `3000`
   - Container port: `3000`
6. Add environment variables:
   - Leave `OPENAI_API_KEY` empty for built-in adventures. Set it securely only if enabling OpenAI.
   - `PORT=3000`
   - `NODE_ENV=production`
   - `OPENAI_MODEL=gpt-4.1-mini`
   - `STORY_TIMEOUT_MS=30000`
   - `RATE_LIMIT_ENABLED=true`
   - `RATE_LIMIT_WINDOW_MS=60000`
   - `RATE_LIMIT_MAX_REQUESTS=60`
   - `IMAGE_RATE_LIMIT_MAX_REQUESTS=20`
   - `CORS_ORIGIN=*` for private/local use, or your exact public app origin for internet deployments
   - `TRUST_PROXY=false` unless your reverse proxy setup requires it
   - `MAX_PENDING_TURNS=120`
   - `MAX_PENDING_TURNS_PER_CLIENT=4`
   - `MAX_PENDING_TURNS_PER_EPISODE=2`
   - `MAX_EPISODE_PLANS=300`
   - `MAX_IMAGE_JOBS=120`
   - `MAX_STORED_IMAGES=120`
   - `ENABLE_IMAGE_GENERATION=false`
   - `IMAGE_MODE=cover_outro`
   - `IMAGE_PROVIDER=openai`
   - `IMAGE_MODEL=gpt-image-1-mini`
   - `IMAGE_QUALITY=medium`
   - `IMAGE_SIZE=1024x1024`
   - `IMAGE_STYLE=cartoon-fantasy`
   - `IMAGE_TIMEOUT_MS=30000`
   - `IMAGE_STORAGE_MODE=memory`
7. Set a restart policy if your Unraid UI/template supports it.
8. Apply/start the container.

Visit:

```text
http://UNRAID_SERVER_IP:3000
```

To test optional images on Unraid, start with:

```text
ENABLE_IMAGE_GENERATION=true
IMAGE_MODE=cover_outro
IMAGE_MODEL=gpt-image-1-mini
IMAGE_QUALITY=medium
```

Use `milestones` or `every_scene` only if you are comfortable with the additional image cost and latency.

## NGINX Proxy Manager Notes

Use NGINX Proxy Manager to forward your chosen domain or subdomain to the Unraid server IP and host port.

Use:

- Scheme: `http`
- Forward hostname/IP: your Unraid server IP
- Forward port: the host port mapped to the container, for example `3000`

The container does not handle HTTPS directly. Let NGINX Proxy Manager handle SSL certificates and HTTPS termination.

Do not hardcode domain names in the app.

## Updating On Unraid

1. Push changes to GitHub.
2. GitHub Actions builds and publishes a new GHCR image.
3. In Unraid, pull/recreate/update the container.
4. If using `latest`, make sure Unraid actually pulls the new image instead of reusing the cached local image.

## Security Notes

- Do not expose `OPENAI_API_KEY` to frontend code.
- Do not commit `.env`.
- Do not store student personal data.
- Keep the app behind NGINX Proxy Manager, Cloudflare, or equivalent controls if exposing it publicly.
- Consider authentication later only if adding saved progress, rosters, admin settings, or other persistent management features.
