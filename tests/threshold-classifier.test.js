import test from "node:test";
import assert from "node:assert/strict";
import { ScanSession } from "../src/core/scan-session.js";

test("safe low-frequency luminance change produces no segments", () => {
  const session = new ScanSession({ gridWidth: 4, gridHeight: 4 });
  session.ingestFrame(frame(0, 0.1));
  session.ingestFrame(frame(400, 0.95));
  session.ingestFrame(frame(800, 0.1));
  const report = session.finish({ sourceLabel: "safe fixture" });
  assert.equal(report.severity, "safe");
  assert.equal(report.segments.length, 0);
});

test("large-area repeated luminance flashes are classified as risk", () => {
  const session = new ScanSession({ gridWidth: 4, gridHeight: 4 });
  [0.1, 0.95, 0.1, 0.95, 0.1, 0.95, 0.1, 0.95, 0.1].forEach((lum, index) => {
    session.ingestFrame(frame(index * 120, lum));
  });
  const report = session.finish({ sourceLabel: "risk fixture" });
  assert.equal(report.severity, "risk");
  assert.equal(report.segments[0].trigger.type, "luminance");
});

test("small-area repeated flashes are classified as caution", () => {
  const session = new ScanSession({ gridWidth: 4, gridHeight: 4 });
  [false, true, false, true, false, true, false, true, false].forEach((active, index) => {
    session.ingestFrame(partialFrame(index * 120, active ? 3 : 0));
  });
  const report = session.finish({ sourceLabel: "caution fixture" });
  assert.equal(report.severity, "caution");
});

test("large-area repeated saturated red flashes are classified as risk", () => {
  const session = new ScanSession({ gridWidth: 4, gridHeight: 4 });
  [0.2, 0.9, 0.2, 0.9, 0.2, 0.9, 0.2, 0.9, 0.2].forEach((redRatio, index) => {
    session.ingestFrame(redFrame(index * 120, redRatio));
  });
  const report = session.finish({ sourceLabel: "red risk fixture" });
  assert.equal(report.severity, "risk");
  assert.equal(report.segments[0].trigger.type, "red");
});

function frame(timestampMs, lum) {
  return {
    timestampMs,
    gridWidth: 4,
    gridHeight: 4,
    cells: Array.from({ length: 16 }, () => ({ lum, redRatio: 0.2 }))
  };
}

function partialFrame(timestampMs, brightCells) {
  return {
    timestampMs,
    gridWidth: 4,
    gridHeight: 4,
    cells: Array.from({ length: 16 }, (_, index) => ({
      lum: index < brightCells ? 0.95 : 0.2,
      redRatio: 0.2
    }))
  };
}

function redFrame(timestampMs, redRatio) {
  return {
    timestampMs,
    gridWidth: 4,
    gridHeight: 4,
    cells: Array.from({ length: 16 }, () => ({
      lum: 0.3,
      redRatio
    }))
  };
}
