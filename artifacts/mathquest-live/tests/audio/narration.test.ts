import assert from "node:assert/strict";
import test from "node:test";
import { mathNarration, speakMath } from "../../src/lib/mathNarration";

test("math narration gives fractions and empty boxes their mathematical meaning", () => {
  assert.equal(speakMath("1/2 + 2/3 = □"), "1 half plus 2 thirds equals blank");
  assert.equal(speakMath("What is 2 3/4 × 1/10?"), "What is 2 and 3 fourths times 1 tenth?");
  assert.equal(speakMath("8 ÷ 2 - 3"), "8 divided by 2 minus 3");
  assert.equal(speakMath("A 5-mile climb to 80°."), "A 5-mile climb to 80 degrees.");
  assert.equal(speakMath("2/25 of 1,200"), "2 over 25 of 1,200");
  assert.equal(speakMath("3/100 + 1/1000"), "3 hundredths plus 1 thousandth");
  assert.equal(speakMath("5/6 > 1/2"), "5 sixths is greater than 1 half");
});

test("narration includes table facts and all options in display order, without repeating fraction cards", () => {
  const text = mathNarration({
    prompt: "Use the table. How many more gems?",
    richDisplay: [
      { type: "table", caption: "Backpack", headers: ["Item", "Count"], rows: [["Gems", 13], ["Feathers", 6]] },
      { type: "fraction", numerator: 5, denominator: 7 },
    ],
    choices: ["6", "19", "7", "1/2"],
  });
  assert.equal(text, "Use the table. How many more gems? Backpack. Gems, 13. Feathers, 6. Choice A, 6. Choice B, 19. Choice C, 7. Choice D, 1 half.");
});
