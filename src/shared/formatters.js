export function formatMs(ms) {
  if (!Number.isFinite(ms)) return "0 ms";
  if (ms < 1000) return `${Math.round(ms)} ms`;
  const seconds = ms / 1000;
  return `${seconds.toFixed(seconds < 10 ? 1 : 0)} s`;
}

export function formatPercent(value) {
  return `${Math.round((value || 0) * 100)}%`;
}

export function formatSeverity(value) {
  return value === "risk" ? "Risk" : value === "caution" ? "Caution" : "Safe";
}
