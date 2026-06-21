import test from "node:test";
import assert from "node:assert/strict";
import { isRedFlashTransition, redRatio } from "../src/core/red-flash-analysis.js";

test("red ratio describes channel dominance", () => {
  assert.equal(redRatio(255, 0, 0), 1);
  assert.equal(redRatio(0, 0, 0), 0);
});

test("red flash transition requires saturated red involvement", () => {
  assert.equal(isRedFlashTransition({ redRatio: 0.2 }, { redRatio: 0.85 }), true);
  assert.equal(isRedFlashTransition({ redRatio: 0.3 }, { redRatio: 0.45 }), false);
});
