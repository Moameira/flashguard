import { ANALYSIS_DEFAULTS } from "../core/constants.js";
import { summarizeImageData } from "../core/frame-sampler.js";

export function createPageVideoSampler(video, callbacks = {}) {
  const options = { ...ANALYSIS_DEFAULTS, ...callbacks.options };
  const canvas = new OffscreenCanvas(options.gridWidth * 4, options.gridHeight * 4);
  const context = canvas.getContext("2d", { willReadFrequently: true });
  const worker = new Worker(chrome.runtime.getURL("src/worker/analysis-worker.js"), { type: "module" });
  let running = false;
  let lastSampleMs = -Infinity;
  let frameCount = 0;

  worker.onmessage = (event) => {
    const { type, payload } = event.data || {};
    if (type === "events" && payload?.events?.length) {
      callbacks.onRisk?.(payload.events);
    }
    if (type === "report") {
      callbacks.onReport?.(payload.report);
    }
  };

  function start() {
    running = true;
    worker.postMessage({ type: "start", payload: { options } });
    schedule();
  }

  function stop() {
    running = false;
    worker.postMessage({
      type: "finish",
      payload: {
        meta: {
          source: "page",
          sourceLabel: callbacks.sourceLabel,
          url: location.href,
          videoDurationMs: Number.isFinite(video.duration) ? video.duration * 1000 : null
        }
      }
    });
  }

  function schedule() {
    if (!running) return;
    if (video.ended || frameCount >= options.maxFrames) {
      stop();
      return;
    }

    if (video.requestVideoFrameCallback) {
      video.requestVideoFrameCallback((_now, metadata) => {
        sample(metadata.mediaTime * 1000);
        schedule();
      });
    } else {
      window.setTimeout(() => {
        sample(video.currentTime * 1000);
        schedule();
      }, 1000 / options.sampleFps);
    }
  }

  function sample(timestampMs) {
    if (!running || video.readyState < HTMLMediaElement.HAVE_CURRENT_DATA) return;
    if (timestampMs - lastSampleMs < 1000 / options.sampleFps) return;

    try {
      context.drawImage(video, 0, 0, canvas.width, canvas.height);
      const imageData = context.getImageData(0, 0, canvas.width, canvas.height);
      const summary = summarizeImageData(imageData, options);
      worker.postMessage({
        type: "frame",
        payload: {
          frame: {
            timestampMs,
            ...summary
          }
        }
      });
      lastSampleMs = timestampMs;
      frameCount += 1;
    } catch (_error) {
      running = false;
    }
  }

  window.setTimeout(() => {
    if (running) stop();
  }, options.liveSampleMs);

  return { start, stop };
}
