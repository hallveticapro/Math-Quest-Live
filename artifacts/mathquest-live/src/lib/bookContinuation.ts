import { buildGenreFallbackEnding, buildGenreFallbackScene } from "@workspace/quest-stories";
import type { GameState } from "../types";

function transition(state: GameState) {
  const { bookPlan, chosenAction, choices, hero, turn, maxTurns } = state;
  if (!bookPlan || !chosenAction || !choices.some(choice => choice.label === chosenAction)) return "";
  const previous = buildGenreFallbackScene(bookPlan, { turn, maxTurns, heroName: hero.name });
  if (previous.choices.some(choice => choice.label === chosenAction)) return "";

  const { genre, helpers } = bookPlan.opening;
  const suggestion = chosenAction.replace(/[.,!?]+$/, "");
  const response = genre === "Winter Lights" ? `${helpers} pricks up both ears at a tiny chime.`
    : genre === "Christmas Express" ? `${helpers} gives a happy whistle.`
    : `The ${helpers} marks their discovery on the map.`;
  return `“${suggestion}!” says ${hero.name}. ${response}\n\n`;
}

export function nextBookPage(state: GameState) {
  const page = buildGenreFallbackScene(state.bookPlan, {
    turn: state.turn + 1, maxTurns: state.maxTurns, heroName: state.hero.name,
    chosenAction: state.chosenAction ?? undefined,
  });
  return { ...page, storyText: transition(state) + page.storyText };
}

export function bookEnding(state: GameState) {
  const page = buildGenreFallbackEnding(state.bookPlan, state.hero.name, state.chosenAction ?? undefined);
  return { ...page, endingText: transition(state) + page.endingText };
}
