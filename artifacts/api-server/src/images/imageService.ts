import { createHash } from "node:crypto";
import { logger } from "../lib/logger";
import { readPositiveInt } from "../lib/positiveInt";
import { getImageConfig, type ImageConfig } from "./imageConfig";
import { shouldGenerateImage } from "./imageModes";
import { buildImageAlt, buildImagePrompt } from "./imagePrompt";
import { getStoredImage, storeImage } from "./imageStore";
import { generateOpenAIImage } from "./providers/openaiImageProvider";
import type { ImageMetadata, ImageRequestContext } from "./imageTypes";

type ImageServiceRequest = {
  context: ImageRequestContext;
  turn?: number;
  maxTurns: number;
  isIntro?: boolean;
  isEnding?: boolean;
};

type Illustration = {
  id: string;
  prompt: string;
  alt: string;
  config: ImageConfig;
};

type ImageJob = { expiresAt: number; image: ImageMetadata };
const inFlight = new Map<string, Promise<ImageMetadata>>();
const imageJobs = new Map<string, ImageJob>();
const IMAGE_JOB_TTL_MS = 45 * 60 * 1000;
const MAX_IMAGE_JOBS = readPositiveInt(process.env.MAX_IMAGE_JOBS, 120);
const failed = {
  enabled: true,
  status: "failed",
  error: "image_generation_failed",
} as const;

export function getImageJobStatus(id: string): ImageMetadata | undefined {
  const job = imageJobs.get(id);
  if (!job) return undefined;
  const { image, expiresAt } = job;
  if (
    expiresAt <= Date.now() ||
    (image.status === "ready" && !getStoredImage(image.imageId))
  ) {
    imageJobs.delete(id);
    return undefined;
  }
  return image;
}

function cleanupImageJobs() {
  for (const id of imageJobs.keys()) getImageJobStatus(id);
}

setInterval(cleanupImageJobs, 5 * 60 * 1000).unref();

function prepareIllustration(
  request: ImageServiceRequest,
): Illustration | undefined {
  const {
    context,
    turn,
    maxTurns,
    isIntro = false,
    isEnding = false,
  } = request;
  const config = getImageConfig();
  if (
    !shouldGenerateImage({
      enabled: config.enabled,
      imageMode: config.mode,
      turn,
      maxTurns,
      isIntro,
      isEnding,
    })
  ) {
    return undefined;
  }

  const prompt = buildImagePrompt(context);
  const key = JSON.stringify([
    prompt,
    config.model,
    config.size,
    config.quality,
    turn,
    maxTurns,
    isIntro,
    isEnding,
  ]);
  const id = `imgjob_${createHash("sha256").update(key).digest("hex").slice(0, 24)}`;
  return { id, prompt, alt: buildImageAlt(context), config };
}

async function generateAndStore({
  prompt,
  alt,
  config,
}: Illustration): Promise<ImageMetadata> {
  const controller = new AbortController();
  let timer: NodeJS.Timeout | undefined;
  const deadline = new Promise<undefined>((resolve) => {
    timer = setTimeout(() => {
      controller.abort();
      resolve(undefined);
    }, config.timeoutMs);
  });

  try {
    const result = await Promise.race([
      generateOpenAIImage({ prompt, alt, config, signal: controller.signal }),
      deadline,
    ]);
    if (!result) {
      logger.warn(
        { timeoutMs: config.timeoutMs },
        "Image generation timed out",
      );
      return failed;
    }
    if (!result.success) return failed;
    const { buffer, contentType, provider, model } = result;
    const imageId = storeImage({ buffer, contentType, alt });
    return {
      enabled: true,
      status: "ready",
      imageId,
      url: `/api/images/${imageId}`,
      alt,
      provider,
      model,
    };
  } finally {
    clearTimeout(timer);
  }
}

function startGeneration(illustration: Illustration) {
  const { id } = illustration;
  const existing = inFlight.get(id);
  if (existing) return existing;
  if (inFlight.size >= MAX_IMAGE_JOBS) return undefined;
  const promise = generateAndStore(illustration)
    .catch(() => {
      logger.warn("Could not store optional illustration");
      return failed;
    })
    .finally(() => inFlight.delete(id));
  inFlight.set(id, promise);
  return promise;
}

export async function maybeGenerateSceneImage(
  request: ImageServiceRequest,
): Promise<ImageMetadata | undefined> {
  const illustration = prepareIllustration(request);
  if (!illustration) return undefined;
  return startGeneration(illustration) ?? failed;
}

export function requestSceneImage(
  request: ImageServiceRequest,
): ImageMetadata | undefined {
  const illustration = prepareIllustration(request);
  if (!illustration) return undefined;
  const { id, alt, config } = illustration;
  const existing = getImageJobStatus(id);
  if (existing) return existing;

  if (imageJobs.size >= MAX_IMAGE_JOBS) cleanupImageJobs();
  if (imageJobs.size >= MAX_IMAGE_JOBS) return failed;
  const promise = startGeneration(illustration);
  if (!promise) return failed;

  const job: ImageJob = {
    expiresAt: Date.now() + IMAGE_JOB_TTL_MS,
    image: {
      enabled: true,
      status: "pending",
      imageId: id,
      statusUrl: `/api/images/status/${id}`,
      alt,
      provider: config.provider,
      model: config.model,
    },
  };
  imageJobs.set(id, job);
  void promise.then((image) => {
    job.image = image;
  });
  return job.image;
}
