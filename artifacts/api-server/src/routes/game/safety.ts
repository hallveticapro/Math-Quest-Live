import type { FallbackEnding, FallbackScene } from "@workspace/quest-stories";

const BANNED_WORDS = [
  "gore", "bloody", "bloodshed", "bleed", "bleeding", "stab", "stabbed",
  "gun", "gunshot", "rifle", "pistol", "weapon", "murder", "kill", "killed",
  "death", "dead", "die", "dies", "died",
  "romance", "romantic", "kiss", "dating", "crush",
  "sexual", "sex", "naked", "nude",
  "profanity", "explicit", "curse word",
  "horror", "nightmare", "horrifying", "terrifying",
  "bully", "bullied", "bullying", "racist", "stereotype",
  "politics", "political", "election", "president", "religion", "religious",
  "drug", "drugs", "alcohol", "beer", "wine", "drunk", "smoking", "vape",
  "vaping",
  "self-harm", "suicide",
  "address", "phone number", "email", "real name", "last name",
];

const MAX_TITLE_LENGTH = 100;
const MAX_STORY_LENGTH = 2000;
const MAX_SUMMARY_LENGTH = 600;
const MAX_ENDING_LENGTH = 2200;
const MAX_BADGE_LENGTH = 60;
const BANNED_PATTERN = new RegExp("\\b(?:" + BANNED_WORDS.join("|").replaceAll(" ", "\\s+") + ")\\b", "i");
const HTML_OR_LINK = /<\/?[a-z][^>]*>|\b(?:https?:\/\/|www\.)|@[\w.-]+\.[a-z]{2}/i;
const INVISIBLE_FORMATTING = /[\p{Cf}\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/u;

export function checkSafety(text: string): boolean {
  return !BANNED_PATTERN.test(text);
}

function safeText(value: unknown, limit: number) {
  if (typeof value !== "string" || value.length > limit) return null;
  const text = value.trim();
  if (!text || INVISIBLE_FORMATTING.test(text)) return null;
  if (HTML_OR_LINK.test(text) || !checkSafety(text)) return null;
  const normalized = text.normalize("NFKC");
  if (normalized !== text && (HTML_OR_LINK.test(normalized) || !checkSafety(normalized))) return null;
  return text;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

export function parseSafeScene(data: unknown): FallbackScene | null {
  if (!isRecord(data) || data.safetyRating !== "kid_safe") return null;
  const sceneTitle = safeText(data.sceneTitle, MAX_TITLE_LENGTH);
  const storyText = safeText(data.storyText, MAX_STORY_LENGTH);
  const storySummary = safeText(data.storySummary, MAX_SUMMARY_LENGTH);
  if (!sceneTitle || !storyText || !storySummary) return null;
  if (!Array.isArray(data.choices) || data.choices.length !== 3) return null;

  const choices = [];
  const labels = new Set<string>();
  for (const [index, choice] of data.choices.entries()) {
    const id = "ABC"[index];
    if (!isRecord(choice) || choice.id !== id) return null;
    const label = safeText(choice.label, 90);
    if (!label) return null;
    const key = label.normalize("NFKC").replace(/\s+/g, " ").toLowerCase();
    if (labels.has(key)) return null;
    labels.add(key);
    choices.push({ id, label });
  }

  return { sceneTitle, storyText, storySummary, choices, safetyRating: "kid_safe" };
}

export function parseSafeEnding(data: unknown): FallbackEnding | null {
  if (!isRecord(data) || data.safetyRating !== "kid_safe") return null;
  const endingTitle = safeText(data.endingTitle, MAX_TITLE_LENGTH);
  const endingText = safeText(data.endingText, MAX_ENDING_LENGTH);
  const badge = safeText(data.badge, MAX_BADGE_LENGTH);
  if (!endingTitle || !endingText || !badge) return null;
  return { endingTitle, endingText, badge, safetyRating: "kid_safe" };
}

export function checkStoryTurnSafety(data: unknown) {
  return parseSafeScene(data) !== null;
}

export function checkEndingSafety(data: unknown) {
  return parseSafeEnding(data) !== null;
}
