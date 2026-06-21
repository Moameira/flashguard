export const FLASHGUARD_VERSION = "0.1.0";

export const ANALYSIS_DEFAULTS = Object.freeze({
  sampleFps: 30,
  gridWidth: 48,
  gridHeight: 27,
  windowMs: 1000,
  liveSampleMs: 15000,
  monitorSampleFps: 15,
  maxMonitorMs: 30 * 60 * 1000,
  maxUploadBytes: 250 * 1024 * 1024,
  maxUploadDurationMs: 10 * 60 * 1000,
  maxFrames: 30 * 60 * 20
});

// WCAG 2.3.1 defines the general flash threshold, red flash threshold,
// 3-flashes-per-second limit, and 25% area limit. FlashGuard uses those
// published values, while simplifying the full Harding-style spatial model.
// References:
// https://www.w3.org/TR/WCAG21/#dfn-general-flash-and-red-flash-thresholds
// https://www.w3.org/WAI/WCAG21/Understanding/three-flashes-or-below-threshold.html
export const WCAG_THRESHOLDS = Object.freeze({
  maxFlashesPerSecond: 3,
  generalLuminanceDelta: 0.1,
  darkerRelativeLuminanceMax: 0.8,
  redRatioMin: 0.8,
  redChromaticityDelta: 0.2,
  areaRatioLimit: 0.25,
  tenDegreeCssPixels: 341 * 256
});

export const SEVERITY = Object.freeze({
  SAFE: "safe",
  CAUTION: "caution",
  RISK: "risk"
});

export const SOURCE_LABELS = Object.freeze({
  luminance: "general luminance flash",
  red: "red flash"
});
