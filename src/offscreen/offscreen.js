import { ANALYSIS_DEFAULTS } from "../core/constants.js";
import { summarizeImageData } from "../core/frame-sampler.js";
import { classifyWindow } from "../core/threshold-classifier.js";
import { MESSAGE } from "../shared/messaging.js";

let activeScan = null;
let activeController = null;

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (message?.type === MESSAGE.STOP_WATCH_MODE) {
    if (activeController) {
      activeController.stopRequested = true;
      sendResponse({ ok: true });
    } else {
      sendResponse({ ok: false, error: "Watch Mode is not running" });
    }
    return false;
  }

  if (message?.type !== MESSAGE.START_OFFSCREEN_SCAN) {
    return false;
  }

  if (activeScan) {
    sendResponse({ ok: false, error: "A scan is already running" });
    return false;
  }

  activeController = { stopRequested: false };
  activeScan = runScan(message.payload, activeController)
    .catch((error) => {
      chrome.runtime.sendMessage({
        type: MESSAGE.OFFSCREEN_SCAN_FAILED,
        payload: { error: error.message }
      });
    })
    .finally(() => {
      activeScan = null;
      activeController = null;
    });

  sendResponse({ ok: true });
  return false;
});

async function runScan(payload, controller) {
  const mode = payload.mode || "quick";
  const streamId = payload.streamId;
  const stream = await navigator.mediaDevices.getUserMedia({
    audio: false,
    video: {
      mandatory: {
        chromeMediaSource: "tab",
        chromeMediaSourceId: streamId
      }
    }
  });

  const video = document.querySelector("#capture");
  video.srcObject = stream;
  await video.play();

  const options = {
    ...ANALYSIS_DEFAULTS,
    sampleFps: mode === "watch" ? ANALYSIS_DEFAULTS.monitorSampleFps : ANALYSIS_DEFAULTS.sampleFps
  };
  const canvas = new OffscreenCanvas(options.gridWidth * 4, options.gridHeight * 4);
  const context = canvas.getContext("2d", { willReadFrequently: true });
  const worker = new Worker(chrome.runtime.getURL("src/worker/analysis-worker.js"), { type: "module" });
  const liveEvents = [];

  const reportPromise = new Promise((resolve) => {
    worker.onmessage = (event) => {
      if (event.data?.type === "events") {
        liveEvents.push(...event.data.payload.events);
      }
      if (event.data?.type === "report") {
        resolve(event.data.payload.report);
      }
    };
  });

  worker.postMessage({ type: "start", payload: { options } });
  const start = performance.now();
  let lastSampleMs = -Infinity;
  const limitMs = mode === "watch" ? options.maxMonitorMs : options.liveSampleMs;
  let riskDetected = false;

  while (performance.now() - start < limitMs && !controller.stopRequested) {
    const elapsedMs = performance.now() - start;
    if (elapsedMs - lastSampleMs >= 1000 / options.sampleFps && video.videoWidth > 0) {
      context.drawImage(video, 0, 0, canvas.width, canvas.height);
      const imageData = context.getImageData(0, 0, canvas.width, canvas.height);
      worker.postMessage({
        type: "frame",
        payload: {
          frame: {
            timestampMs: elapsedMs,
            ...summarizeImageData(imageData, options)
          }
        }
      });
      lastSampleMs = elapsedMs;

      if (mode === "watch" && liveEvents.length) {
        const recentTriggers = classifyWindow(
          liveEvents,
          Math.max(0, elapsedMs - options.windowMs),
          elapsedMs
        );
        if (recentTriggers.some((trigger) => trigger.severity === "risk")) {
          riskDetected = true;
          break;
        }
      }
    }
    await wait(16);
  }

  worker.postMessage({
    type: "finish",
    payload: {
      meta: {
        source: "tab-capture",
        sourceLabel: mode === "watch" ? "Watch Mode session" : "Visible tab sample",
        durationMs: mode === "watch" ? performance.now() - start : options.liveSampleMs,
        sampleWindowMs: mode === "watch" ? performance.now() - start : options.liveSampleMs,
        mode
      }
    }
  });

  const report = await reportPromise;
  for (const track of stream.getTracks()) track.stop();
  video.srcObject = null;

  const messageType = mode === "watch"
    ? (riskDetected ? MESSAGE.OFFSCREEN_WATCH_RISK : MESSAGE.OFFSCREEN_WATCH_STOPPED)
    : MESSAGE.OFFSCREEN_SCAN_COMPLETE;

  await chrome.runtime.sendMessage({
    type: messageType,
    payload: {
      report,
      targetTabId: payload.targetTabId
    }
  });
}

function wait(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
