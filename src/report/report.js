import { SOURCE_LABELS } from "../core/constants.js";
import { reportTitle } from "../core/report-model.js";
import { formatMs, formatPercent, formatSeverity } from "../shared/formatters.js";
import { getReport } from "../shared/storage.js";
import { drawTimeline } from "./timeline-canvas.js";

const params = new URLSearchParams(location.search);
const report = await getReport(params.get("id"));

if (!report) {
  document.querySelector("#title").textContent = "No report found";
} else {
  render(report);
}

function render(data) {
  document.title = reportTitle(data);
  document.querySelector("#title").textContent = data.meta?.sourceLabel || "Video flash report";
  const badge = document.querySelector("#severityBadge");
  badge.textContent = formatSeverity(data.severity);
  badge.className = `severity-badge severity-${data.severity}`;
  document.querySelector("#frames").textContent = String(data.meta?.frameCount || 0);
  document.querySelector("#sampleRate").textContent = `${data.meta?.sampleFps || 0} Hz`;
  document.querySelector("#grid").textContent = `${data.meta?.gridWidth || 0} x ${data.meta?.gridHeight || 0}`;
  document.querySelector("#segments").textContent = String(data.segments?.length || 0);
  const errorMessage = document.querySelector("#errorMessage");
  if (data.meta?.error) {
    errorMessage.hidden = false;
    errorMessage.textContent = data.meta.error;
  }
  drawTimeline(document.querySelector("#timeline"), data);
  renderSegments(data.segments || []);
}

function renderSegments(segments) {
  const root = document.querySelector("#segmentList");
  if (!segments.length) {
    root.innerHTML = `<div class="segment-row"><p>No flagged windows found.</p></div>`;
    return;
  }

  root.innerHTML = segments.map((segment) => `
    <article class="segment-row">
      <strong class="severity-${segment.severity}">${formatSeverity(segment.severity)}</strong>
      <p>${SOURCE_LABELS[segment.trigger.type] || segment.trigger.type}</p>
      <p class="measure">${formatMs(segment.startMs)} to ${formatMs(segment.endMs)}</p>
      <p class="measure">${segment.trigger.count} flashes, ${formatPercent(segment.trigger.maxArea)} area</p>
    </article>
  `).join("");
}
