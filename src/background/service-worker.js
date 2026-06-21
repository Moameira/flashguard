import { MESSAGE } from "../shared/messaging.js";
import { getSettings, saveReport, saveWatchStatus } from "../shared/storage.js";

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (message?.type === MESSAGE.START_TAB_SCAN) {
    startTabScan(message.payload?.tabId, message.payload?.mode || "quick")
      .then((response) => sendResponse(response))
      .catch((error) => sendResponse({ ok: false, error: error.message }));
    return true;
  }

  if (message?.type === MESSAGE.STOP_WATCH_MODE) {
    stopWatchMode()
      .then((response) => sendResponse(response))
      .catch((error) => sendResponse({ ok: false, error: error.message }));
    return true;
  }

  if (message?.type === MESSAGE.OFFSCREEN_SCAN_COMPLETE) {
    finishOffscreenScan(message.payload?.report)
      .then((response) => sendResponse(response))
      .catch((error) => sendResponse({ ok: false, error: error.message }));
    return true;
  }

  if (message?.type === MESSAGE.OFFSCREEN_WATCH_RISK) {
    finishWatchRisk(message.payload)
      .then((response) => sendResponse(response))
      .catch((error) => sendResponse({ ok: false, error: error.message }));
    return true;
  }

  if (message?.type === MESSAGE.OFFSCREEN_WATCH_STOPPED) {
    finishWatchStopped(message.payload?.report)
      .then((response) => sendResponse(response))
      .catch((error) => sendResponse({ ok: false, error: error.message }));
    return true;
  }

  if (message?.type === MESSAGE.OFFSCREEN_SCAN_FAILED) {
    handleScanFailure(message.payload?.error || "The offscreen scan failed before producing a report.")
      .then((response) => sendResponse(response))
      .catch((error) => sendResponse({ ok: false, error: error.message }));
    return true;
  }

  if (message?.type === MESSAGE.OPEN_REPORT) {
    openReport(message.payload?.reportId);
    sendResponse({ ok: true });
    return false;
  }

  return false;
});

async function startTabScan(tabId, mode) {
  if (!tabId) {
    throw new Error("No active tab was available to scan");
  }

  await ensureOffscreenDocument();
  const streamId = await getStreamId(tabId);

  chrome.action.setBadgeText({ text: mode === "watch" ? "ON" : "15" });
  chrome.action.setBadgeBackgroundColor({ color: "#315f63" });

  await chrome.runtime.sendMessage({
    type: MESSAGE.START_OFFSCREEN_SCAN,
    payload: { streamId, mode, targetTabId: tabId }
  });

  if (mode === "watch") {
    await saveWatchStatus({
      active: true,
      eventCount: 0,
      startedAt: new Date().toISOString(),
      targetTabId: tabId
    });
  }

  return { ok: true };
}

async function stopWatchMode() {
  await ensureOffscreenDocument();
  await chrome.runtime.sendMessage({ type: MESSAGE.STOP_WATCH_MODE });
  return { ok: true };
}

async function finishOffscreenScan(report) {
  if (!report) {
    throw new Error("The offscreen scan did not return a report");
  }

  const reportId = await saveReport(report);
  chrome.action.setBadgeText({ text: "" });
  openReport(reportId);
  return { ok: true, reportId };
}

async function finishWatchRisk(payload = {}) {
  const { report, targetTabId } = payload;
  if (!report) {
    throw new Error("Watch Mode detected risk but did not return a report");
  }

  const reportId = await saveReport(report);
  await saveWatchStatus({
    active: false,
    eventCount: report.events?.length || 0,
    startedAt: null,
    targetTabId: null,
    reportId
  });
  chrome.action.setBadgeText({ text: "!" });
  chrome.action.setBadgeBackgroundColor({ color: "#87464a" });

  const settings = await getSettings();
  if (targetTabId) {
    await chrome.tabs.sendMessage(targetTabId, {
      type: MESSAGE.APPLY_RISK_ACTION,
      payload: { reportId, settings }
    }).catch(() => {});
  }

  openReport(reportId);
  return { ok: true, reportId };
}

async function finishWatchStopped(report) {
  const reportId = report ? await saveReport(report) : null;
  await saveWatchStatus({
    active: false,
    eventCount: report?.events?.length || 0,
    startedAt: null,
    targetTabId: null,
    reportId
  });
  chrome.action.setBadgeText({ text: "" });
  if (reportId) openReport(reportId);
  return { ok: true, reportId };
}

async function ensureOffscreenDocument() {
  const url = chrome.runtime.getURL("src/offscreen/offscreen.html");

  if (await hasOffscreenDocument(url)) {
    return;
  }

  const documentOptions = {
    url,
    justification: "FlashGuard samples the currently visible tab for a short user-requested safety scan."
  };

  try {
    await chrome.offscreen.createDocument({
      ...documentOptions,
      reasons: ["USER_MEDIA", "WORKERS"]
    });
  } catch (_error) {
    await chrome.offscreen.createDocument({
      ...documentOptions,
      reasons: ["DISPLAY_MEDIA", "WORKERS"]
    });
  }
}

async function hasOffscreenDocument(url) {
  if (chrome.runtime.getContexts) {
    const contexts = await chrome.runtime.getContexts({
      contextTypes: ["OFFSCREEN_DOCUMENT"],
      documentUrls: [url]
    });
    return contexts.length > 0;
  }

  if (chrome.offscreen.hasDocument) {
    return chrome.offscreen.hasDocument();
  }

  return false;
}

function getStreamId(tabId) {
  return new Promise((resolve, reject) => {
    chrome.tabCapture.getMediaStreamId({ targetTabId: tabId }, (streamId) => {
      const error = chrome.runtime.lastError;
      if (error || !streamId) {
        reject(new Error(error?.message || "Could not start tab capture"));
      } else {
        resolve(streamId);
      }
    });
  });
}

function openReport(reportId) {
  const url = chrome.runtime.getURL(`src/report/report.html${reportId ? `?id=${reportId}` : ""}`);
  chrome.tabs.create({ url });
}

async function openFailureReport(error) {
  await saveWatchStatus({
    active: false,
    eventCount: 0,
    startedAt: null,
    targetTabId: null
  });
  const reportId = await saveReport({
    meta: {
      source: "tab-capture",
      sourceLabel: "Visible tab sample",
      generatedAt: new Date().toISOString(),
      error
    },
    severity: "safe",
    events: [],
    segments: []
  });
  openReport(reportId);
}

async function handleScanFailure(error) {
  chrome.action.setBadgeText({ text: "!" });
  chrome.action.setBadgeBackgroundColor({ color: "#87464a" });
  await openFailureReport(error);
  return { ok: true };
}
