import assert from "node:assert/strict";
import { test } from "node:test";
import { checkSafety, parseSafeEnding, parseSafeScene } from "../src/routes/game/safety.js";
import { FALLBACK_ENDING, FALLBACK_SCENE } from "../src/routes/game/storyFallbacks.js";

test("word boundaries keep safe vocabulary intact and catch punctuation and mixed case", () => {
  for (const text of ["A compass!", "A diecut star", "skill", "pick a winner", "The night marches on", "a moon addressable by magic"]) {
    assert.equal(checkSafety(text), true, text);
  }
  for (const text of ["Gun.", "a NIGHTMARE!", "“Death”", "real  name", "PHONE\nNUMBER", "a self-harm reference", "(alcohol)", "EMAIL"]) {
    assert.equal(checkSafety(text), false, text);
  }
});

test("normalizing a provider field can only add protection", () => {
  for (const text of ["<br>", "＜b＞word＜/b＞", "EMAIL™", "ＥＭＡＩＬ", "e\u200bmail", "contact@example.invalid", "www.example.invalid"]) {
    for (const field of ["sceneTitle", "storyText", "storySummary"]) {
      assert.equal(parseSafeScene({ ...FALLBACK_SCENE, [field]: text }), null, field);
    }
    for (const field of ["endingTitle", "endingText", "badge"]) {
      assert.equal(parseSafeEnding({ ...FALLBACK_ENDING, [field]: text }), null, field);
    }
  }
});

test("provider copy is trimmed and each action remains distinct once displayed", () => {
  const actions = FALLBACK_SCENE.choices;
  const duplicate = { id: "C", label: actions[0].label.toUpperCase().replaceAll(" ", "\n") };
  assert.equal(parseSafeScene({ ...FALLBACK_SCENE, choices: [actions[0], actions[1], duplicate] }), null);
  const parsed = parseSafeScene({
    ...FALLBACK_SCENE,
    storyText: "  Line one.\n\nLine two.  ",
    choices: actions.map(choice => ({ ...choice, label: "  " + choice.label })),
  });
  assert.equal(parsed?.storyText, "Line one.\n\nLine two.");
  assert.deepEqual(parsed?.choices, actions);
});
