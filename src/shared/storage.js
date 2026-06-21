const DEFAULT_SETTINGS = Object.freeze({
  autoScan: true,
  dimOnRisk: true,
  pauseOnRisk: false
});

export async function getSettings() {
  const result = await chrome.storage.local.get({ flashguardSettings: DEFAULT_SETTINGS });
  return { ...DEFAULT_SETTINGS, ...result.flashguardSettings };
}

export async function saveSettings(settings) {
  await chrome.storage.local.set({
    flashguardSettings: { ...DEFAULT_SETTINGS, ...settings }
  });
}

export async function saveReport(report) {
  const id = `report-${Date.now()}`;
  await chrome.storage.local.set({ [id]: report, latestFlashGuardReportId: id });
  return id;
}

export async function getReport(id) {
  const key = id || (await chrome.storage.local.get("latestFlashGuardReportId")).latestFlashGuardReportId;
  if (!key) return null;
  const result = await chrome.storage.local.get(key);
  return result[key] || null;
}

export async function getWatchStatus() {
  const result = await chrome.storage.local.get({
    flashguardWatchStatus: { active: false, eventCount: 0, startedAt: null, targetTabId: null }
  });
  return result.flashguardWatchStatus;
}

export async function saveWatchStatus(status) {
  await chrome.storage.local.set({ flashguardWatchStatus: status });
}
