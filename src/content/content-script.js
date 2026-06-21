(async () => {
  const [{ VideoRegistry }, { getSettings }, { createOverlay }] = await Promise.all([
    import(chrome.runtime.getURL("src/content/video-registry.js")),
    import(chrome.runtime.getURL("src/shared/storage.js")),
    import(chrome.runtime.getURL("src/content/overlay.js"))
  ]);

  const settings = await getSettings();
  const overlay = createOverlay(settings);
  const registry = new VideoRegistry({ settings, overlay });
  registry.observe();

  if (settings.autoScan) {
    registry.scanVisibleVideos();
  }

  chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
    if (message?.type === "FLASHGUARD_GET_PAGE_STATUS") {
      sendResponse(registry.status());
      return false;
    }

    if (message?.type === "FLASHGUARD_START_PAGE_SCAN") {
      registry.scanVisibleVideos();
      sendResponse(registry.status());
      return false;
    }

    if (message?.type === "FLASHGUARD_SETTINGS_UPDATED") {
      registry.updateSettings(message.payload.settings);
      overlay.updateSettings(message.payload.settings);
      sendResponse({ ok: true });
      return false;
    }

    if (message?.type === "FLASHGUARD_APPLY_RISK_ACTION") {
      registry.applyRiskAction(message.payload);
      sendResponse({ ok: true });
      return false;
    }

    return false;
  });
})();
