import assert from "node:assert/strict";
import { test } from "node:test";
import { INITIAL_STATE, type PlayedChapter } from "../../src/types";
import { currentChapter, storyHistory } from "../../src/lib/storyHistory";

const sample = {
  ...INITIAL_STATE,
  sceneTitle: "The Footprints",
  storyText: "  A fox tugs on the blue ribbon.\n\nWhere will it lead?  ",
  chosenAction: "Follow the fox",
  illustration: {
    enabled: true, status: "ready", imageId: "img_secret", url: "/api/images/img_secret",
    alt: "A picture", provider: "studio", model: "image",
  } as const,
};

test("book pages preserve what the reader saw, while story requests send only narrative and choices", () => {
  const first = currentChapter(sample);
  assert.equal(first.illustration, sample.illustration);
  assert.equal(first.choice, sample.chosenAction);
  assert.equal(first.text, sample.storyText);
  const state = {
    ...sample, completedChapters: [first], sceneTitle: "The Bell", storyText: "In a tower.",
  };
  const history = storyHistory(state, "Ring it");
  assert.equal(history, "Intro: The Footprints\nA fox tugs on the blue ribbon.\n\nWhere will it lead?\n\nChosen action: Follow the fox\n\nChapter 2: The Bell\nIn a tower.\n\nChosen action: Ring it");
  assert.doesNotMatch(history, /img_secret|studio|picture/);
  assert.equal(storyHistory({ ...state, chosenAction: "Ring it" }), history);
});

test("all sixteen chapters fit in the book even when the server receives the latest 9,000 characters", () => {
  const completedChapters: PlayedChapter[] = [];
  for (let i = 1; i <= 16; i++) {
    const state = {
      ...sample, sceneTitle: "Chapter heading " + i, chosenAction: "Choose " + i,
      storyText: "☀️❄️".repeat(280), completedChapters,
    };
    const history = storyHistory(state);
    assert.ok(history.length <= 9000);
    assert.ok(history.endsWith("Chosen action: Choose " + i));
    assert.ok(history.includes("Chapter heading " + i));
    assert.equal(history.includes("trimmed"), i >= 8);
    assert.ok(!history.includes("trimmed") || /trimmed for length\.\nChapter \d+:/.test(history));
    completedChapters.push(currentChapter(state));
  }
  assert.equal(completedChapters.length, 16);
  assert.equal(completedChapters[0].choice, "Choose 1");
  assert.ok(storyHistory({ ...sample, storyText: "✨".repeat(12000) }).length <= 9000);
});
