import { ANALYSIS_DEFAULTS, SEVERITY, WCAG_THRESHOLDS } from "./constants.js";

export function classifyWindow(events, windowStartMs, windowEndMs) {
  const inWindow = events.filter((event) =>
    event.timestampMs >= windowStartMs && event.timestampMs <= windowEndMs
  );
  const byType = groupByType(inWindow);
  const triggered = [];

  for (const [type, list] of Object.entries(byType)) {
    if (list.length > WCAG_THRESHOLDS.maxFlashesPerSecond) {
      const maxArea = Math.max(...list.map((event) => event.areaRatio));
      const severity = maxArea > WCAG_THRESHOLDS.areaRatioLimit ? SEVERITY.RISK : SEVERITY.CAUTION;
      triggered.push({
        type,
        severity,
        count: list.length,
        maxArea,
        threshold: `${WCAG_THRESHOLDS.maxFlashesPerSecond} flashes/second and ${WCAG_THRESHOLDS.areaRatioLimit * 100}% area`
      });
    }
  }

  return triggered;
}

export function classifyScan(events, durationMs, windowMs = ANALYSIS_DEFAULTS.windowMs) {
  const segments = [];
  const stepMs = 100;
  const lastStart = Math.max(0, durationMs - windowMs);

  for (let start = 0; start <= lastStart; start += stepMs) {
    const triggers = classifyWindow(events, start, start + windowMs);
    for (const trigger of triggers) {
      segments.push({
        startMs: start,
        endMs: start + windowMs,
        severity: trigger.severity,
        trigger
      });
    }
  }

  return mergeSegments(segments);
}

export function worstSeverity(segments) {
  if (segments.some((segment) => segment.severity === SEVERITY.RISK)) return SEVERITY.RISK;
  if (segments.some((segment) => segment.severity === SEVERITY.CAUTION)) return SEVERITY.CAUTION;
  return SEVERITY.SAFE;
}

function groupByType(events) {
  return events.reduce((groups, event) => {
    groups[event.type] ??= [];
    groups[event.type].push(event);
    return groups;
  }, {});
}

function mergeSegments(segments) {
  const sorted = [...segments].sort((a, b) => a.startMs - b.startMs);
  const merged = [];

  for (const segment of sorted) {
    const previous = merged[merged.length - 1];
    const sameTrigger = previous && previous.trigger.type === segment.trigger.type &&
      previous.severity === segment.severity;
    if (sameTrigger && segment.startMs <= previous.endMs) {
      previous.endMs = Math.max(previous.endMs, segment.endMs);
      previous.trigger.count = Math.max(previous.trigger.count, segment.trigger.count);
      previous.trigger.maxArea = Math.max(previous.trigger.maxArea, segment.trigger.maxArea);
    } else {
      merged.push({
        ...segment,
        trigger: { ...segment.trigger }
      });
    }
  }

  return merged;
}
