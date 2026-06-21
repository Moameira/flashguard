import { ANALYSIS_DEFAULTS } from "./constants.js";
import { isGeneralFlashTransition, transitionDirection } from "./luminance-analysis.js";
import { isRedFlashTransition } from "./red-flash-analysis.js";
import { classifyScan, worstSeverity } from "./threshold-classifier.js";

export class ScanSession {
  constructor(options = {}) {
    this.options = { ...ANALYSIS_DEFAULTS, ...options };
    this.previousFrame = null;
    this.previousTransitions = null;
    this.events = [];
    this.frameCount = 0;
    this.durationMs = 0;
  }

  ingestFrame(frame) {
    this.frameCount += 1;
    this.durationMs = Math.max(this.durationMs, frame.timestampMs);

    if (!this.previousFrame) {
      this.previousFrame = frame;
      this.previousTransitions = createEmptyTransitions(frame.cells.length);
      return [];
    }

    const frameEvents = [];
    for (let index = 0; index < frame.cells.length; index += 1) {
      const previousCell = this.previousFrame.cells[index];
      const currentCell = frame.cells[index];
      const lumDirection = transitionDirection(previousCell.lum, currentCell.lum);
      const redDirection = transitionDirection(previousCell.redRatio, currentCell.redRatio);

      if (isGeneralFlashTransition(previousCell.lum, currentCell.lum)) {
        const previousDirection = this.previousTransitions.luminance[index];
        if (previousDirection && previousDirection !== lumDirection) {
          frameEvents.push(makeEvent("luminance", frame, index));
        }
        this.previousTransitions.luminance[index] = lumDirection;
      }

      if (isRedFlashTransition(previousCell, currentCell)) {
        const previousDirection = this.previousTransitions.red[index];
        if (previousDirection && previousDirection !== redDirection) {
          frameEvents.push(makeEvent("red", frame, index));
        }
        this.previousTransitions.red[index] = redDirection;
      }
    }

    const coalesced = coalesceCellEvents(frameEvents, frame.cells.length);
    this.events.push(...coalesced);
    this.previousFrame = frame;
    return coalesced;
  }

  finish(meta = {}) {
    const segments = classifyScan(this.events, this.durationMs, this.options.windowMs);
    return {
      meta: {
        ...meta,
        sampleFps: this.options.sampleFps,
        gridWidth: this.options.gridWidth,
        gridHeight: this.options.gridHeight,
        frameCount: this.frameCount,
        durationMs: this.durationMs,
        generatedAt: new Date().toISOString()
      },
      severity: worstSeverity(segments),
      events: this.events,
      segments
    };
  }
}

function createEmptyTransitions(length) {
  return {
    luminance: new Array(length).fill(0),
    red: new Array(length).fill(0)
  };
}

function makeEvent(type, frame, cellIndex) {
  return {
    type,
    timestampMs: frame.timestampMs,
    cellIndex,
    areaRatio: 0
  };
}

function coalesceCellEvents(events, cellCount) {
  const grouped = events.reduce((groups, event) => {
    groups[event.type] ??= [];
    groups[event.type].push(event);
    return groups;
  }, {});

  return Object.entries(grouped).map(([type, list]) => ({
    type,
    timestampMs: Math.min(...list.map((event) => event.timestampMs)),
    cellIndexes: list.map((event) => event.cellIndex),
    areaRatio: list.length / cellCount
  }));
}
