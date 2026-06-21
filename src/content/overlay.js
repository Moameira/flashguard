export function createOverlay(settings) {
  let currentSettings = settings;
  const roots = new WeakMap();

  function show(video, detail, reportId) {
    const root = ensureRoot(video);
    root.querySelector("[data-flashguard-copy]").textContent =
      "Flash pattern detected. Review before continuing.";
    const button = root.querySelector("button");
    button.onclick = () => {
      if (reportId) {
        chrome.runtime.sendMessage({ type: "FLASHGUARD_OPEN_REPORT", payload: { reportId } });
      }
      root.hidden = true;
      video.style.filter = "";
    };
    root.hidden = false;
  }

  function dim(video) {
    if (currentSettings.dimOnRisk) {
      video.style.filter = "brightness(0.55) contrast(0.9)";
    }
  }

  function updateSettings(settings) {
    currentSettings = settings;
  }

  function ensureRoot(video) {
    if (roots.has(video)) return roots.get(video);
    const root = document.createElement("div");
    root.className = "flashguard-overlay";
    root.innerHTML = `
      <div class="flashguard-panel" role="status" aria-live="polite">
        <strong>FlashGuard notice</strong>
        <span data-flashguard-copy>Review before continuing.</span>
        <button type="button">Open report</button>
      </div>
    `;
    Object.assign(root.style, overlayStyle());
    Object.assign(root.querySelector(".flashguard-panel").style, panelStyle());
    Object.assign(root.querySelector("button").style, buttonStyle());
    document.documentElement.append(root);
    position(root, video);
    window.addEventListener("resize", () => position(root, video));
    window.addEventListener("scroll", () => position(root, video), true);
    roots.set(video, root);
    return root;
  }

  return { show, dim, updateSettings };
}

function position(root, video) {
  const rect = video.getBoundingClientRect();
  root.style.left = `${Math.max(12, rect.left + 12)}px`;
  root.style.top = `${Math.max(12, rect.top + 12)}px`;
}

function overlayStyle() {
  return {
    position: "fixed",
    zIndex: "2147483647",
    maxWidth: "320px",
    font: "13px/1.45 ui-sans-serif, system-ui, sans-serif",
    color: "#28251f"
  };
}

function panelStyle() {
  return {
    display: "grid",
    gap: "7px",
    padding: "12px",
    background: "#eee7dc",
    border: "1px solid #cfc2b0",
    boxShadow: "0 8px 24px rgba(40, 37, 31, 0.16)"
  };
}

function buttonStyle() {
  return {
    border: "1px solid #7f5c55",
    background: "#fbf7ef",
    color: "#472d2f",
    padding: "6px 9px",
    font: "inherit",
    cursor: "pointer"
  };
}
