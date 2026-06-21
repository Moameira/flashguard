import { SOURCE_LABELS } from "./constants.js";

export function reportTitle(report) {
  const label = report?.meta?.sourceLabel || "Video scan";
  return `FlashGuard report: ${label}`;
}

export function summarizeReport(report) {
  const segments = report?.segments || [];
  const events = report?.events || [];
  return {
    severity: report?.severity || "safe",
    segmentCount: segments.length,
    eventCount: events.length,
    sourceTypes: [...new Set(events.map((event) => SOURCE_LABELS[event.type] || event.type))]
  };
}
