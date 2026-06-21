import { formatMs, formatPercent } from "../shared/formatters.js";

export function drawTimeline(canvas, report) {
  const ctx = canvas.getContext("2d");
  const width = canvas.width;
  const height = canvas.height;
  const padding = { left: 70, right: 28, top: 36, bottom: 52 };
  const plotWidth = width - padding.left - padding.right;
  const plotHeight = height - padding.top - padding.bottom;
  const duration = Math.max(report?.meta?.durationMs || report?.meta?.videoDurationMs || 1000, 1000);

  ctx.clearRect(0, 0, width, height);
  ctx.fillStyle = "#f5efe5";
  ctx.fillRect(0, 0, width, height);
  drawRules(ctx, padding, plotWidth, plotHeight, duration);
  drawSegments(ctx, report.segments || [], padding, plotWidth, plotHeight, duration);
  drawEvents(ctx, report.events || [], padding, plotWidth, plotHeight, duration);
  drawLegend(ctx, width);
}

function drawRules(ctx, padding, plotWidth, plotHeight, duration) {
  ctx.strokeStyle = "#c9bca9";
  ctx.lineWidth = 1;
  ctx.font = "13px ui-monospace, monospace";
  ctx.fillStyle = "#60594f";

  for (let i = 0; i <= 4; i += 1) {
    const y = padding.top + (plotHeight * i) / 4;
    ctx.beginPath();
    ctx.moveTo(padding.left, y);
    ctx.lineTo(padding.left + plotWidth, y);
    ctx.stroke();
    ctx.fillText(formatPercent(1 - i / 4), 18, y + 4);
  }

  for (let i = 0; i <= 5; i += 1) {
    const x = padding.left + (plotWidth * i) / 5;
    ctx.beginPath();
    ctx.moveTo(x, padding.top);
    ctx.lineTo(x, padding.top + plotHeight);
    ctx.stroke();
    ctx.fillText(formatMs((duration * i) / 5), x - 18, padding.top + plotHeight + 28);
  }
}

function drawSegments(ctx, segments, padding, plotWidth, plotHeight, duration) {
  for (const segment of segments) {
    const x = padding.left + (segment.startMs / duration) * plotWidth;
    const w = Math.max(3, ((segment.endMs - segment.startMs) / duration) * plotWidth);
    ctx.fillStyle = segment.severity === "risk" ? "rgba(135, 70, 74, 0.16)" : "rgba(154, 113, 65, 0.16)";
    ctx.fillRect(x, padding.top, w, plotHeight);
  }
}

function drawEvents(ctx, events, padding, plotWidth, plotHeight, duration) {
  for (const event of events) {
    const x = padding.left + (event.timestampMs / duration) * plotWidth;
    const y = padding.top + plotHeight - Math.min(1, event.areaRatio) * plotHeight;
    ctx.strokeStyle = event.type === "red" ? "#87464a" : "#315f63";
    ctx.fillStyle = ctx.strokeStyle;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(x, padding.top + plotHeight);
    ctx.lineTo(x, y);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(x, y, 3.2, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawLegend(ctx, width) {
  ctx.font = "13px ui-sans-serif, system-ui, sans-serif";
  ctx.fillStyle = "#315f63";
  ctx.fillRect(width - 250, 20, 14, 3);
  ctx.fillText("luminance", width - 228, 25);
  ctx.fillStyle = "#87464a";
  ctx.fillRect(width - 135, 20, 14, 3);
  ctx.fillText("red flash", width - 113, 25);
}
