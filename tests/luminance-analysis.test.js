import test from "node:test";
import assert from "node:assert/strict";
import { isGeneralFlashTransition, relativeLuminance } from "../src/core/luminance-analysis.js";

test("relative luminance maps black below white", () => {
  assert.equal(relativeLuminance(0, 0, 0), 0);
  assert.equal(relativeLuminance(255, 255, 255), 1);
});

test("general flash transition requires enough luminance change", () => {
  assert.equal(isGeneralFlashTransition(0.1, 0.25), true);
  assert.equal(isGeneralFlashTransition(0.7, 0.75), false);
  assert.equal(isGeneralFlashTransition(0.82, 0.96), false);
});
