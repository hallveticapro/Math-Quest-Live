import { providerFailure, requireOpenAI } from "../../lib/openaiClient";
import { logger } from "../../lib/logger";
import type { ImageConfig } from "../imageConfig";
import type { ProviderImageResult } from "../imageTypes";

const pngSignature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
const MAX_ENCODED_BYTES = 16 * 1024 * 1024;

export async function generateOpenAIImage({
  prompt,
  alt,
  config,
  signal,
}: {
  prompt: string;
  alt: string;
  config: ImageConfig;
  signal: AbortSignal;
}): Promise<ProviderImageResult> {
  try {
    const openai = requireOpenAI();
    const response = await openai.images.generate(
      {
        model: config.model,
        prompt,
        n: 1,
        size: config.size,
        quality: config.quality,
        output_format: "png",
        moderation: "auto",
      },
      { signal },
    );

    const encoded = response.data?.[0]?.b64_json;
    if (typeof encoded !== "string" || encoded.length > MAX_ENCODED_BYTES) {
      return { success: false, error: "image_generation_failed" };
    }
    const buffer = Buffer.from(encoded, "base64");
    if (
      buffer.length < 45 ||
      !buffer.subarray(0, pngSignature.length).equals(pngSignature)
    ) {
      return { success: false, error: "image_generation_failed" };
    }

    return {
      success: true,
      buffer,
      contentType: "image/png",
      alt,
      provider: "openai",
      model: config.model,
    };
  } catch (error) {
    if (!signal.aborted)
      logger.warn(providerFailure(error), "OpenAI image generation failed");
    return { success: false, error: "image_generation_failed" };
  }
}
