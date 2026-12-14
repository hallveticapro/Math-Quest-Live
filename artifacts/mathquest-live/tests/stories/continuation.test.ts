import assert from "node:assert/strict";
import { test } from "node:test";
import {
  buildGenreFallbackEnding, buildGenreFallbackScene, createLocalPlan, QUEST_GENRES,
} from "@workspace/quest-stories";
import { bookEnding, nextBookPage } from "../../src/lib/bookContinuation";
import { INITIAL_STATE } from "../../src/types";

test("a custom path appears only when it was offered and chosen, even on the last page", () => {
  for (const genre of QUEST_GENRES) {
    const hero = { ...INITIAL_STATE.hero, name: "Jade" };
    const bookPlan = createLocalPlan(genre);
    const state = {
      ...INITIAL_STATE, bookPlan, hero, maxTurns: 8,
      choices: [{ id: "A", label: "Look behind the curtain!" }],
      chosenAction: "Look behind the curtain!",
    };
    for (const text of [nextBookPage(state).storyText, bookEnding({ ...state, turn: 8 }).endingText]) {
      assert.ok(text.startsWith("“Look behind the curtain!” says Jade."));
      assert.match(text, new RegExp(bookPlan.opening.helpers));
    }
    const unknown = { ...state, chosenAction: "NEVER_OFFERED" };
    assert.doesNotMatch(nextBookPage(unknown).storyText, /NEVER_OFFERED/);
    assert.doesNotMatch(bookEnding({ ...unknown, turn: 8 }).endingText, /NEVER_OFFERED/);
  }
});

test("a matching choice keeps its exact authored result through a service interruption", () => {
  for (const genre of QUEST_GENRES) {
    const bookPlan = createLocalPlan(genre);
    const hero = { ...INITIAL_STATE.hero, name: "Jade" };
    for (const turn of [1, 8]) {
      const page = buildGenreFallbackScene(bookPlan, { turn, maxTurns: 8, heroName: hero.name });
      for (const { label } of page.choices) {
        const state = { ...INITIAL_STATE, ...page, turn, maxTurns: 8, hero, bookPlan, chosenAction: label };
        if (turn === 1) {
          assert.deepEqual(nextBookPage(state), buildGenreFallbackScene(bookPlan, {
            turn: 2, maxTurns: 8, heroName: hero.name, chosenAction: label,
          }));
        } else {
          assert.deepEqual(bookEnding(state), buildGenreFallbackEnding(bookPlan, hero.name, label));
        }
      }
    }
  }
});
