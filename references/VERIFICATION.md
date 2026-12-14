# MathQuest Live verification

The comparison starts at `41e5a8d` (94 commits). This record pairs problems found in that history with checks that exercise the behavior as it works today. For example, the current cover timeout supersedes the older fixed 30-second limit. The [improvement log](IMPROVEMENTS.tsv) records the counterexamples and measurements behind individual changes.

## Repeating the checks

Use the [workspace setup](../README.md#local-development) and run these commands at the repository root. The API tests use a loopback provider with synthetic responses. A real provider key is unnecessary.

```sh
pnpm install --frozen-lockfile
pnpm --filter @workspace/api-spec run codegen
git diff --exit-code -- lib/api-client-react/src lib/api-zod/src
npm run build
npm run validate:math
npm run validate:images
npm run validate:quest-starts
npm run test:unit
pnpm exec playwright install --with-deps
npm run test:browsers
pnpm audit --prod
pnpm audit
```

For Chromium alone use `npm run test:smoke`. Leave `PLAYWRIGHT_BASE_URL` unset to run the production build on loopback and include the full journeys. A headless Linux host needs an audio output, which can be virtual, for Firefox playback checks. Use a clean process environment for the no-key run.

## Regression map

Test filenames below refer to the [browser and math tests](../artifacts/mathquest-live/tests), [server tests](../artifacts/api-server/tests) and [shared story tests](../lib/quest-stories/tests). A row may cover several earlier changes. Content preferences and obsolete implementation details are excluded.

| Earlier change | Behavior that must hold | Regression coverage |
| --- | --- | --- |
| `acea37d`, `1ab4bb1`, `3c3b933` | Preset choices, plain story text, safe fantasy words and no provider-controlled image or state fields | `story-safety.test.ts`, `game-input.test.ts`, `api-errors.test.ts` |
| `0893cfd`, `57cdeb5` | The app opens in a nested directory, starts without a key and reserves room before requesting paid work | `static.test.ts`, `tooling/environment.test.ts`, `game-routes.test.ts`, `provider-contract.test.ts`, `rate-limit.test.ts` and the container check below |
| `f64ebda`, `00a338c` | All four levels map to their documented bands. Advanced stays in Grade 5. Recovery uses the supporting band. | `math/benchmark-scope.test.ts`, `math/session.test.ts`, `validate:math` |
| `bee6717`, `c95b952` | Prefer unused skill groups outside the two most recent distinct domains and retain other levels’ history | `math/session.test.ts`, `learning.journey.ts` |
| `97afcdc`, `04716da`, `031d682`, `43a7202`, `0c77a9c`, `664c48b` | Preserve units, fraction equivalence, table relationships and meaningful spoken forms | `math/arithmetic.test.ts`, `math/generation-bounds.test.ts`, `audio/narration.test.ts`, `math/diagrams.test.ts`, `learning.journey.ts` |
| `4054cba`, `03398be`, `975178c`, `866740c` | Keep choices, settings, exit and replay controls reachable on short screens. Cancel leaves the same question active. | `dialogs.journey.ts`, `setup.journey.ts`, `themes.journey.ts`, `main-flow.smoke.spec.ts`, `seasonal.journey.ts` |
| `89512be`, `5d3072e`, `d0bfaae`, `664c48b` | Gesture start, 50% music, independent effects, speech interruption and no stale audio after leaving | `audio/music.test.ts`, `audio-controls.spec.ts`, `music.journey.ts`, `session.spec.ts` |
| `ce933c3`, `c63c8ad`, `7760002` | Quick Start and custom setup lead straight to a playable story. Setup is preset-only and colors reset on refresh. | `setup.journey.ts`, `main-flow.smoke.spec.ts`, `title.spec.ts`, `stories/worlds.test.ts` |
| `c97f387`, `797e230`, `1520fb6`, `67ca63e` | The selected world and last action survive direct, prepared and built-in paths, including the ending | `story-paths.test.ts`, `story-fallback.test.ts`, `seasonal.test.ts`, `stories.test.ts`, `stories/continuation.test.ts`, `stories/history.test.ts` |
| `44b63cd`, `c419eaa`, `1a13c00`, `41e5a8d` | Blocking art observes the configured deadline. Other pages stay playable. Late completions cannot replace newer jobs. | `image-gates.test.ts`, `illustration.spec.ts`, `session.spec.ts`, `validate:images` |
| `efd1163`, `675e322` | One prepared response has one reader. A cancelled or expired turn cannot change a new game. | `prepared-turn-store.test.ts`, `game-routes.test.ts`, `game-input.test.ts`, `session.spec.ts` |

## What the checks establish

- **One reader per prepared turn.** The in-memory store claims the entry before yielding to its promise. While that reader waits, the entry still counts toward capacity. A concurrent reader sees an unavailable entry. Tests force this ordering with one held promise and two real HTTP requests. These guarantees apply within one process.
- **Unambiguous answers.** Separate checks compare rational values and expanded sums, enumerate decimal ties and operand ranges, and evaluate all 1,638 inputs to the advanced expression translation. Repeated random sequences exercise every registered generator. A sample cannot establish the behavior of all future generators.
- **Progress and variety.** A choice prepares a page. Only a correct answer reveals it. A double click, a repeated missed choice or a late response cannot award another chapter. A skill cycle starts over only for the exhausted level. Signature de-duplication remains bounded so an exhausted generator cannot hang the game.
- **Authored stories.** The opening validator counts 922,368 allowed combinations across all worlds. Shared tests walk each length and verify the effects of the offered choices. This does not enumerate every possible complete playthrough or predict live AI output.
- **Session privacy.** The storybook keeps the pages the student saw in memory. Only the narrative fields and choices needed for continuation are passed back. Browser speech availability and the device’s chosen voice remain platform-dependent.

## Additional local verification

These checks ran during the December 14 iterations on a Linux host. Device and browser differences may affect the results.

- Opened and completed both eight-chapter seasonal stories. Captured 64 desktop and phone views including illustrations, math, hints, recap and replay. Checked 84 storybook and reward layouts and 24 automated accessibility scans for the two seasonal books and a classic one.
- Ran axe across 51 game views, including seven themes, with no reported violations. Artwork left contrast cases for manual review. Sampling 1,638 rendered text regions across 58 views and 21 hover states found no below-threshold text in the sample. A full conformance assessment would also need assistive technology and manual testing.
- Played all 24 classic worlds through eight challenges each, with 432 desktop and phone views. Checked 103 math skills across 413 layouts, including 104 open hints. No measured text overflow or overlapping answer controls remained in that run.
- With four long seasonal sessions sharing one request budget, the earlier in-progress client received 47 HTTP 429s across 60 pages. The client that switches to built-in pages received three, one per affected game, and kept all 60 titles in sequence. This compares two development iterations under the same limits.
- Exercised a rootless local Docker build on loopback with an empty key, a read-only filesystem, no capabilities and a 512 MiB limit. Checked the unprivileged user, health, HTML, compressed script, both epilogues and the three-choice Winter Lights opening.
- Played and rendered audio through browser Web Audio and a virtual output. Measured tracks separately from feedback mixes. See [music and feedback](ASSETS.md#music-and-feedback). Speech tests use deterministic browser doubles. No physical device lab, live screen-reader session, paid provider request or public deployment was part of this run.

## Measured results

On December 14, the production build at `3422998` passed all 174 unit and integration tests and 47 browser journeys each on Chromium, Firefox and WebKit. The frozen install, generated client comparison, type checks, build and three content validators also passed. The two dependency audits reported 11 production findings and 85 across the whole workspace at baseline. Both returned zero on the updated lockfile that day.

| Median | Desktop before | Desktop after | Phone before | Phone after |
| --- | ---: | ---: | ---: | ---: |
| First contentful paint | 928 ms | 592 ms | 916 ms | 592 ms |
| Launch to first choice | 754 ms | 151 ms | 751 ms | 144 ms |
| JavaScript transferred | 503.9 kB | 159.0 kB | 503.9 kB | 159.0 kB |
| Title screen transferred | 563.8 kB | 401.8 kB | 563.8 kB | 368.2 kB |

These are local measurements against `41e5a8d`. Both production servers used the built-in story path with no provider key. Each column uses seven fresh Chromium contexts, with build order alternating by round. One earlier warm-up round overlapped a browser test and is excluded. The desktop viewport was 1280 × 800 and the phone viewport was 390 × 844. Both used a 1× pixel ratio, 4× CPU slowdown, 8 Mb/s down, 4 Mb/s up and 60 ms latency. External font hosts were blocked for both builds.

First choice time starts with the Quick Start button that rolls a hero and ends at the first animation frame with an enabled choice. Transfer counts include same-origin responses on the title screen, in decimal kB. The server now serves compressed scripts. The decoded JavaScript grew slightly, from 503.9 to 505.4 kB. The title also includes local fonts and illustrations.

A separate Node 22.24 benchmark checked story validation with 208 inputs in 11 alternating batches per version, 15 passes per batch. The median cost per validation went from 89.70 to 5.20 microseconds. This measures a single operation, separate from the browser timings.
