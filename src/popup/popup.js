import { icons } from "../shared/icons.js";
import { MESSAGE } from "../shared/messaging.js";
import { getSettings, getWatchStatus, saveReport, saveSettings } from "../shared/storage.js";
import { summarizeImageData } from "../core/frame-sampler.js";
import { ANALYSIS_DEFAULTS } from "../core/constants.js";
import { validateUploadDuration, validateUploadFile } from "../shared/upload-validation.js";

const els = {
  videoCount: document.querySelector("#videoCount"),
  scanCount: document.querySelector("#scanCount"),
  watchState: document.querySelector("#watchState"),
  scanPage: document.querySelector("#scanPage"),
  watchMode: document.querySelector("#watchMode"),
  openReport: document.querySelector("#openReport"),
  fileInput: document.querySelector("#fileInput"),
  autoScan: document.querySelector("#autoScan"),
  dimOnRisk: document.querySelector("#dimOnRisk"),
  pauseOnRisk: document.querySelector("#pauseOnRisk"),
  message: document.querySelector("#message")
};

for (const node of document.querySelectorAll("[data-icon]")) {
  node.innerHTML = icons[node.dataset.icon] || "";
}

const settings = await getSettings();
els.autoScan.checked = settings.autoScan;
els.dimOnRisk.checked = settings.dimOnRisk;
els.pauseOnRisk.checked = settings.pauseOnRisk;
await refreshStatus();
await refreshWatchStatus();

els.scanPage.addEventListener("click", async () => {
  els.scanPage.disabled = true;
  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    const response = await chrome.runtime.sendMessage({
      type: MESSAGE.START_TAB_SCAN,
      payload: { tabId: tab?.id }
    });
    if (!response?.ok) {
      throw new Error(response?.error || "Could not start tab scan");
    }
    els.message.textContent = "Started a 15 second scan. Stay on the video tab; the report will open when it finishes.";
  } catch (error) {
    await sendToActiveTab({ type: MESSAGE.START_PAGE_SCAN });
    els.message.textContent = "Screen capture was not available, so FlashGuard started the page-video scanner instead.";
  } finally {
    els.scanPage.disabled = false;
    await refreshStatus();
  }
});

els.watchMode.addEventListener("click", async () => {
  els.watchMode.disabled = true;
  try {
    const status = await getWatchStatus();
    if (status.active) {
      await chrome.runtime.sendMessage({ type: MESSAGE.STOP_WATCH_MODE });
      els.message.textContent = "Watch Mode stopped. Opening the session report.";
    } else {
      const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
      const response = await chrome.runtime.sendMessage({
        type: MESSAGE.START_TAB_SCAN,
        payload: { tabId: tab?.id, mode: "watch" }
      });
      if (!response?.ok) {
        throw new Error(response?.error || "Could not start Watch Mode");
      }
      els.message.textContent = "Watch Mode is running. Keep the video tab open while you watch.";
    }
  } catch (error) {
    els.message.textContent = error.message || "Watch Mode could not start.";
  } finally {
    els.watchMode.disabled = false;
    await refreshWatchStatus();
  }
});

els.openReport.addEventListener("click", async () => {
  const status = await refreshStatus();
  chrome.runtime.sendMessage({
    type: MESSAGE.OPEN_REPORT,
    payload: { reportId: status?.latestReportId }
  });
});

els.fileInput.addEventListener("change", async () => {
  const file = els.fileInput.files?.[0];
  if (!file) return;
  els.fileInput.disabled = true;
  try {
    await validateUploadFile(file);
    els.message.textContent = "Sampling uploaded video. Keep this popup open.";
    const report = await scanUploadedFile(file);
    const reportId = await saveReport(report);
    chrome.runtime.sendMessage({ type: MESSAGE.OPEN_REPORT, payload: { reportId } });
  } catch (error) {
    els.message.textContent = error.message || "Upload could not be scanned.";
  } finally {
    els.fileInput.value = "";
    els.fileInput.disabled = false;
  }
});

for (const input of [els.autoScan, els.dimOnRisk, els.pauseOnRisk]) {
  input.addEventListener("change", async () => {
    const next = {
      autoScan: els.autoScan.checked,
      dimOnRisk: els.dimOnRisk.checked,
      pauseOnRisk: els.pauseOnRisk.checked
    };
    await saveSettings(next);
    await sendToActiveTab({ type: MESSAGE.SETTINGS_UPDATED, payload: { settings: next } });
  });
}

async function refreshWatchStatus() {
  const status = await getWatchStatus();
  els.watchState.textContent = status.active ? "On" : "Off";
  els.watchMode.innerHTML = status.active
    ? "Stop Watch Mode"
    : `<span class="icon">${icons.waveform}</span>Watch Mode`;
  return status;
}

async function refreshStatus() {
  const status = await sendToActiveTab({ type: MESSAGE.GET_PAGE_STATUS }).catch(() => null);
  els.videoCount.textContent = String(status?.videos ?? 0);
  els.scanCount.textContent = String(status?.scanning ?? 0);
  return status;
}

async function sendToActiveTab(message) {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (!tab?.id) return null;
  return chrome.tabs.sendMessage(tab.id, message).catch(() => null);
}

async function scanUploadedFile(file) {
  const video = document.createElement("video");
  video.muted = true;
  video.src = URL.createObjectURL(file);

  try {
    await once(video, "loadedmetadata");
    validateUploadDuration(video.duration);

    const options = ANALYSIS_DEFAULTS;
    const canvas = new OffscreenCanvas(options.gridWidth * 4, options.gridHeight * 4);
    const context = canvas.getContext("2d", { willReadFrequently: true });
    const worker = new Worker(chrome.runtime.getURL("src/worker/analysis-worker.js"), { type: "module" });
    const reportPromise = new Promise((resolve) => {
      worker.onmessage = (event) => {
        if (event.data?.type === "report") resolve(event.data.payload.report);
      };
    });

    worker.postMessage({ type: "start", payload: { options } });
    const duration = Math.min(video.duration || 0, ANALYSIS_DEFAULTS.maxUploadDurationMs / 1000);
    const step = 1 / options.sampleFps;

    for (let time = 0; time < duration; time += step) {
      video.currentTime = time;
      await once(video, "seeked");
      context.drawImage(video, 0, 0, canvas.width, canvas.height);
      const imageData = context.getImageData(0, 0, canvas.width, canvas.height);
      worker.postMessage({
        type: "frame",
        payload: {
          frame: {
            timestampMs: time * 1000,
            ...summarizeImageData(imageData, options)
          }
        }
      });
    }

    worker.postMessage({
      type: "finish",
      payload: {
        meta: {
          source: "upload",
          sourceLabel: file.name,
          videoDurationMs: video.duration * 1000,
          maxUploadDurationMs: ANALYSIS_DEFAULTS.maxUploadDurationMs,
          maxUploadBytes: ANALYSIS_DEFAULTS.maxUploadBytes
        }
      }
    });
    return reportPromise;
  } finally {
    URL.revokeObjectURL(video.src);
  }
}

function once(target, eventName) {
  return new Promise((resolve) => target.addEventListener(eventName, resolve, { once: true }));
}
