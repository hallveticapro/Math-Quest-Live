import type { ImageRequestContext } from "./imageTypes";

const MAX_SUMMARY_LENGTH = 420;
const UNSAFE_CHARS = /[<>{}[\]\\]/g;
const WHITESPACE = /\s+/g;

function cleanText(value: string | undefined, fallback: string) {
  const cleaned = (value ?? fallback)
    .replace(UNSAFE_CHARS, " ")
    .replace(WHITESPACE, " ")
    .trim();
  return (cleaned || fallback).slice(0, MAX_SUMMARY_LENGTH);
}

function heroDescription(context: ImageRequestContext) {
  const { hero } = context;
  return `${cleanText(hero.name, "a MathQuest hero")}, a ${cleanText(hero.ancestry, "fantasy")} ${cleanText(hero.className, "adventurer")}`;
}

function ancestrySafetyNote(context: ImageRequestContext) {
  if (context.hero.ancestry.trim().toLowerCase() !== "mango") return "";
  return "If the hero is shown as a Mango, depict a cheerful cartoon fruit-shaped adventurer with friendly storybook charm, never gross, creepy, realistic, or body-horror.";
}

function adventureSafetyNote(context: ImageRequestContext) {
  const adventureSeed = context.adventureSeed.trim().toLowerCase();
  if (adventureSeed.startsWith("winter lights")) {
    return "A winter nature adventure with ice chimes, luminous northern lights, snowy pines and a friendly white arctic fox in a teal scarf. Keep this world free of holiday symbols.";
  }
  if (adventureSeed.startsWith("christmas express")) {
    return "A festive snowy Christmas village, a crimson train with golden trim, a robin conductor in a tiny green cap, handmade paper stars and decorated evergreen trees. Focus on neighbors helping each other. No religious imagery or recognizable characters.";
  }
  if (adventureSeed.includes("snack escape")) {
    return "For Snack Escape, show silly cartoon picnic or kitchen escape energy only; no biting, chewing, mouths about to eat anyone, injuries, horror, or realistic danger.";
  }
  if (adventureSeed.includes("pop band quest")) {
    return "For Pop Band Quest, show a cheerful fictional performance crew, rehearsal room, stage lights, costumes, instruments, or dance practice energy only; no real celebrities, real music groups, brand logos, readable text, romance, or crowd danger.";
  }
  return "";
}

export function buildImageAlt(context: ImageRequestContext) {
  return `A colorful cartoon fantasy storybook illustration of ${heroDescription(context)} in ${context.adventureSeed}.`;
}

export function buildImagePrompt(context: ImageRequestContext) {
  const sceneSummary = cleanText(
    context.storySummary ?? context.storyText,
    "a bright, magical puzzle adventure scene",
  );
  const action = context.chosenAction ? `Chosen action: ${cleanText(context.chosenAction, "a safe adventure choice")}.` : "";

  return [
    "Create a colorful cartoon fantasy storybook illustration for upper elementary students.",
    "Bright, whimsical, adventurous, classroom-safe, clean shapes, expressive characters, magical lighting.",
    "Not photorealistic. ABSOLUTELY NO readable text, letters, words, numbers, math symbols, labels, logos, captions, signs, or UI should appear anywhere in the image.",
    "Decorative unreadable magical glyphs, abstract runes, and ornamental markings are allowed only if they do not form real letters, words, or numbers.",
    "No gore, injuries, death, horror, romance, frightening realism, or realistic weapons harming people.",
    "No stereotypes tied to ancestry, species, gender, or class. No real people. No student likenesses.",
    ancestrySafetyNote(context),
    adventureSafetyNote(context),
    `Adventure: ${cleanText(context.adventureSeed, "a magical quest")}.`,
    `Moment: ${context.kind}.`,
    `Scene title: ${cleanText(context.sceneTitle, "A MathQuest adventure scene")}.`,
    `Scene: ${sceneSummary}.`,
    `Hero: ${heroDescription(context)}.`,
    `Challenge level: ${cleanText(context.difficulty, "Medium")}.`,
    action,
  ].filter(Boolean).join(" ");
}
