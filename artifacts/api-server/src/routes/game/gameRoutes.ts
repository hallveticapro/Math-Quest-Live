import { Router, type Request } from "express";
import {
  StartGameBody,
  TakeTurnBody,
  GetEndingBody,
  ResolvePreparedGameStepBody,
} from "@workspace/api-zod";
import {
  buildStartPrompt,
  buildTurnPrompt,
  buildEndingPrompt,
  createEpisodePlan,
  type TurnData,
  type EndingData,
} from "./storyPrompt.js";
import { parseSafeScene, parseSafeEnding } from "./safety.js";
import {
  isValidStoryStateText,
  parsePrepareBody,
  validateCommonGameInput,
  validatePreparedGameInput,
} from "./gameInputValidation.js";
import {
  buildGenreFallbackEnding,
  buildGenreFallbackScene,
} from "@workspace/quest-stories";
import type { StoryTurnData, StoryEndingData } from "./storyRouteTypes.js";
import {
  createPendingTurn,
  consumePendingTurn,
  readStoryTimeoutMs,
  resolveEpisodePlan,
  storeEpisodePlan,
} from "./preparedTurnStore.js";
import { openai, providerFailure, requireOpenAI, STORY_MODEL } from "../../lib/openaiClient.js";
import { maybeGenerateSceneImage, requestSceneImage } from "../../images/imageService.js";
import type { ImageMetadata } from "../../images/imageTypes.js";

const router = Router();

function withOptionalImage<T extends object>(data: T, image: ImageMetadata | undefined) {
  if (!image || image.status === "failed") return data;
  return { ...data, image };
}

function isMilestoneTurn(turn: number, maxTurns: number) {
  return Number.isInteger(turn) && turn > 0 && turn <= maxTurns && turn % 2 === 0;
}

async function callOpenAI(prompt: string): Promise<string> {
  const openai = requireOpenAI();
  const controller = new AbortController();
  const timeoutMs = readStoryTimeoutMs();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const response = await openai.chat.completions.create(
      {
        model: STORY_MODEL,
        max_completion_tokens: 1024,
        messages: [
          {
            role: "user",
            content: prompt,
          },
        ],
        response_format: { type: "json_object" },
      },
      { signal: controller.signal },
    );

    return response.choices[0]?.message?.content ?? "";
  } catch (err) {
    if (controller.signal.aborted) {
      throw new Error("story_generation_timeout");
    }
    throw err;
  } finally {
    clearTimeout(timer);
  }
}

function parseJSON(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    const match = text.match(/\{[\s\S]*\}/);
    if (match) {
      return JSON.parse(match[0]);
    }
    throw new Error("No valid JSON found in response");
  }
}

type TurnRequest = Omit<TurnData, "episodePlan"> & { episodeId?: string };
type EndingRequest = Omit<EndingData, "episodePlan"> & { episodeId?: string; chosenAction?: string };

async function generateTurn(data: TurnRequest, log: Request["log"]): Promise<StoryTurnData> {
  const episodePlan = resolveEpisodePlan(data, data.episodeId);
  const fallbackScene = buildGenreFallbackScene(episodePlan, { ...data, heroName: data.hero.name });
  if (!openai) return fallbackScene;

  try {
    const raw = await callOpenAI(buildTurnPrompt({ ...data, episodePlan }));
    const turnData = parseSafeScene(parseJSON(raw));
    if (!turnData) {
      log.warn("AI output failed safety check, using fallback");
      return fallbackScene;
    }

    const image = requestSceneImage({
      context: {
        kind: isMilestoneTurn(data.turn, data.maxTurns) ? "milestone" : "scene",
        hero: data.hero,
        adventureSeed: `${episodePlan.opening.genre}: ${episodePlan.opening.setting}`,
        difficulty: data.difficulty,
        sceneTitle: turnData.sceneTitle,
        storyText: turnData.storyText,
        storySummary: turnData.storySummary,
        chosenAction: data.chosenAction,
      },
      turn: data.turn,
      maxTurns: data.maxTurns,
    });
    return withOptionalImage(turnData, image);
  } catch (err) {
    log.error(providerFailure(err), "Failed to generate turn scene");
    return fallbackScene;
  }
}

async function generateEnding(data: EndingRequest, log: Request["log"]): Promise<StoryEndingData> {
  const episodePlan = resolveEpisodePlan(data, data.episodeId);
  const fallbackEnding = buildGenreFallbackEnding(episodePlan, data.hero.name, data.chosenAction);
  if (!openai) return fallbackEnding;

  try {
    const prompt = buildEndingPrompt({
      ...data,
      storySummary: data.chosenAction
        ? `${data.storySummary} The hero chose to ${data.chosenAction}.`
        : data.storySummary,
      episodePlan,
    });
    const raw = await callOpenAI(prompt);
    const endingData = parseSafeEnding(parseJSON(raw));
    if (!endingData) {
      log.warn("AI ending failed safety check, using fallback");
      return fallbackEnding;
    }

    const image = await maybeGenerateSceneImage({
      context: {
        kind: "ending",
        hero: data.hero,
        adventureSeed: `${episodePlan.opening.genre}: ${episodePlan.opening.setting}`,
        difficulty: data.difficulty,
        sceneTitle: endingData.endingTitle,
        storyText: endingData.endingText,
        storySummary: data.storySummary,
        chosenAction: data.chosenAction,
      },
      turn: data.turn,
      maxTurns: data.maxTurns,
      isEnding: true,
    });
    return withOptionalImage(endingData, image);
  } catch (err) {
    log.error(providerFailure(err), "Failed to generate ending");
    return fallbackEnding;
  }
}

router.post("/prepare", (req, res) => {
  const parsed = parsePrepareBody(req.body);
  if (!parsed || !validatePreparedGameInput(parsed)) {
    res.status(400).json({ error: "Invalid request body" });
    return;
  }

  const clientKey = req.ip ?? "unknown";
  const stored = createPendingTurn({
    clientKey,
    episodeId: parsed.episodeId,
    generate: async () => parsed.kind === "ending"
      ? {
          kind: "ending", turn: parsed.turn,
          data: await generateEnding({ ...parsed, mathSolved: parsed.mathSolved ?? parsed.maxTurns }, req.log),
        }
      : {
          kind: "turn", turn: parsed.turn,
          data: await generateTurn({
            ...parsed,
            mathResult: "The student selected this action and is solving the required math challenge before the next scene is shown.",
          }, req.log),
        },
  });

  if (!stored.ok) {
    res.status(stored.status).json({ error: stored.error, message: stored.message });
    return;
  }

  res.json({ pendingId: stored.pendingId, kind: parsed.kind, turn: parsed.turn });
});

router.post("/resolve", async (req, res) => {
  const parsed = ResolvePreparedGameStepBody.safeParse(req.body);
  const pendingId = parsed.success ? parsed.data.pendingId : "";
  if (!pendingId.startsWith("pending_")) {
    res.status(400).json({ error: "Invalid request body" });
    return;
  }

  try {
    const result = await consumePendingTurn(pendingId);
    if (!result) {
      res.status(404).json({ error: "Prepared turn not found" });
      return;
    }
    res.json(result);
  } catch (err) {
    req.log.error(providerFailure(err), "Failed to resolve prepared turn");
    res.status(500).json({ error: "Prepared turn failed" });
  }
});

router.post("/start", async (req, res) => {
  const parsed = StartGameBody.safeParse(req.body);
  if (!parsed.success || !validateCommonGameInput(parsed.data)) {
    res.status(400).json({ error: "Invalid request body" });
    return;
  }

  const episodePlan = createEpisodePlan(parsed.data);
  const episodeId = storeEpisodePlan(episodePlan);
  if (!episodeId) {
    res.status(503).json({
      error: "capacity_reached",
      message: "The Chronicle is holding too many open quest notes right now. Please try again in a moment.",
    });
    return;
  }

  const { setting, objective, helpers, detail } = episodePlan.opening;
  const bookOpening = { setting, objective, helpers, detail };
  const fallbackScene = buildGenreFallbackScene(episodePlan, { turn: 1, maxTurns: parsed.data.maxTurns, heroName: parsed.data.hero.name });
  if (!openai) {
    res.json({ ...fallbackScene, episodeId, bookOpening });
    return;
  }

  try {
    const prompt = buildStartPrompt(parsed.data, episodePlan);
    const raw = await callOpenAI(prompt);
    const turnData = parseSafeScene(parseJSON(raw));

    if (!turnData) {
      req.log.warn("AI output failed safety check, using fallback");
      res.json({ ...fallbackScene, episodeId, bookOpening });
      return;
    }

    const image = await maybeGenerateSceneImage({
      context: {
        kind: "intro",
        hero: parsed.data.hero,
        adventureSeed: `${episodePlan.opening.genre}: ${episodePlan.opening.setting}`,
        difficulty: parsed.data.difficulty,
        sceneTitle: turnData.sceneTitle,
        storyText: turnData.storyText,
        storySummary: turnData.storySummary,
      },
      maxTurns: parsed.data.maxTurns,
      isIntro: true,
    });

    res.json(withOptionalImage({ ...turnData, episodeId, bookOpening }, image));
  } catch (err) {
    req.log.error(providerFailure(err), "Failed to generate start scene");
    res.json({ ...fallbackScene, episodeId, bookOpening });
  }
});

router.post("/turn", async (req, res) => {
  const parsed = TakeTurnBody.safeParse(req.body);
  if (
    !parsed.success ||
    !validateCommonGameInput(parsed.data) ||
    !Number.isInteger(parsed.data.turn) ||
    parsed.data.turn < 1 ||
    parsed.data.turn > parsed.data.maxTurns ||
    !isValidStoryStateText(parsed.data.storySummary, 1600) ||
    (parsed.data.storyHistory !== undefined && parsed.data.storyHistory.length > 12000) ||
    !isValidStoryStateText(parsed.data.chosenAction, 90) ||
    !isValidStoryStateText(parsed.data.mathResult, 160)
  ) {
    res.status(400).json({ error: "Invalid request body" });
    return;
  }

  res.json(await generateTurn(parsed.data, req.log));
});

router.post("/ending", async (req, res) => {
  const parsed = GetEndingBody.safeParse(req.body);
  if (
    !parsed.success ||
    !validateCommonGameInput(parsed.data) ||
    !Number.isInteger(parsed.data.turn) ||
    parsed.data.turn < 1 ||
    parsed.data.turn > parsed.data.maxTurns ||
    (parsed.data.chosenAction !== undefined && !isValidStoryStateText(parsed.data.chosenAction, 90)) ||
    !Number.isInteger(parsed.data.mathSolved) ||
    parsed.data.mathSolved < 0 ||
    parsed.data.mathSolved > parsed.data.maxTurns ||
    !isValidStoryStateText(parsed.data.storySummary, 1600) ||
    (parsed.data.storyHistory !== undefined && parsed.data.storyHistory.length > 12000)
  ) {
    res.status(400).json({ error: "Invalid request body" });
    return;
  }

  res.json(await generateEnding(parsed.data, req.log));
});

export default router;
