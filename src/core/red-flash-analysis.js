import { WCAG_THRESHOLDS } from "./constants.js";

export function redRatio(r, g, b) {
  const total = r + g + b;
  return total === 0 ? 0 : r / total;
}

export function isSaturatedRed(r, g, b) {
  return redRatio(r, g, b) >= WCAG_THRESHOLDS.redRatioMin;
}

export function isRedFlashTransition(previousCell, currentCell) {
  const involvedSaturatedRed = previousCell.redRatio >= WCAG_THRESHOLDS.redRatioMin ||
    currentCell.redRatio >= WCAG_THRESHOLDS.redRatioMin;
  const redDelta = Math.abs(currentCell.redRatio - previousCell.redRatio);
  return involvedSaturatedRed && redDelta > WCAG_THRESHOLDS.redChromaticityDelta;
}
