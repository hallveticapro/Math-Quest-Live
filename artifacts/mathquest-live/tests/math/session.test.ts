import assert from "node:assert/strict";
import test from "node:test";
import { FL_BEST_MATH_BANDS } from "../../src/math/floridaBestMath";
import { QuestPractice } from "../../src/mathEngine";

function seededDraws(seed: number) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

test("a full quest prefers unused skills outside the two most recent domains", t => {
  t.mock.method(Math, "random", seededDraws(781));
  for (const band of Object.values(FL_BEST_MATH_BANDS)) {
    for (let run = 0; run < 64; run++) {
      const practice = new QuestPractice();
      const used = new Set<string>();
      let recent: string[] = [];
      for (let chapter = 1; chapter <= 16; chapter++) {
        const unused = band.skills.filter(skill => !used.has(skill.varietyGroup ?? skill.id));
        const options = unused.filter(skill => !recent.includes(skill.domain));
        const problem = practice.next(band.label);
        assert.equal(problem.difficulty, band.label);
        assert.ok((options.length ? options : unused).some(skill => skill.id === problem.skillId),
          `${band.label} chapter ${chapter} picked ${problem.skillId} after ${recent}`);
        used.add(problem.varietyGroup);
        recent = [...recent.filter(domain => domain !== problem.domain), problem.domain].slice(-2);
      }
    }
  }
});

test("using every Grade 3 skill leaves the Grade 4 cycle intact after switching back", t => {
  t.mock.method(Math, "random", seededDraws(5308));
  for (let run = 0; run < 64; run++) {
    const practice = new QuestPractice();
    const first = practice.next("Medium");
    const signatures = new Set<string>();
    for (let i = 0; i < 11; i++) {
      const pair = [practice.next("Easy"), practice.recovery("Easy")];
      for (const problem of pair) {
        assert.ok(!signatures.has(problem.signature));
        signatures.add(problem.signature);
      }
    }
    for (let i = 0; i < 4; i++) {
      assert.notEqual(practice.next("Medium").varietyGroup, first.varietyGroup, `quest ${run + 1}`);
    }
  }
});

test("each recovery uses the supporting level and never repeats the missed problem", t => {
  t.mock.method(Math, "random", seededDraws(692));
  for (const [level, support] of Object.entries({ Easy: "Easy", Medium: "Easy", Hard: "Medium", Extreme: "Hard" })) {
    const practice = new QuestPractice();
    for (let chapter = 1; chapter <= 16; chapter++) {
      const problem = practice.next(level);
      const recovery = practice.recovery(level);
      assert.equal(recovery.difficulty, support);
      assert.notEqual(recovery.signature, problem.signature);
    }
  }
});
