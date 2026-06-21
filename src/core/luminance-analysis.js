import { WCAG_THRESHOLDS } from "./constants.js";

export function srgbToLinear(value) {
  const channel = value / 255;
  return channel <= 0.04045
    ? channel / 12.92
    : Math.pow((channel + 0.055) / 1.055, 2.4);
}

export function relativeLuminance(r, g, b) {
  return 0.2126 * srgbToLinear(r) + 0.7152 * srgbToLinear(g) + 0.0722 * srgbToLinear(b);
}

export function isGeneralFlashTransition(previousLum, currentLum) {
  const delta = Math.abs(currentLum - previousLum);
  const darker = Math.min(previousLum, currentLum);
  return delta >= WCAG_THRESHOLDS.generalLuminanceDelta &&
    darker < WCAG_THRESHOLDS.darkerRelativeLuminanceMax;
}

export function transitionDirection(previousValue, currentValue) {
  if (currentValue > previousValue) return 1;
  if (currentValue < previousValue) return -1;
  return 0;
}
