import OpenAI from "openai";

const apiKey = process.env.OPENAI_API_KEY?.trim();

export const openai =
  apiKey && apiKey !== "your_openai_api_key_here"
    ? new OpenAI({ apiKey, maxRetries: 0 })
    : null;

export function requireOpenAI() {
  if (!openai) {
    throw new Error("openai_unconfigured");
  }

  return openai;
}

export const STORY_MODEL = process.env.OPENAI_MODEL || "gpt-4.1-mini";

export function providerFailure(error: unknown) {
  if (error instanceof OpenAI.APIError) {
    return { reason: "provider", status: error.status };
  }
  const timedOut =
    error instanceof Error && error.message === "story_generation_timeout";
  return { reason: timedOut ? "timeout" : "generation" };
}
