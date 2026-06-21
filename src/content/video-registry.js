import { createPageVideoSampler } from "./page-video-sampler.js";
import { saveReport } from "../shared/storage.js";

export class VideoRegistry {
  constructor({ settings, overlay }) {
    this.settings = settings;
    this.overlay = overlay;
    this.entries = new Map();
    this.observer = null;
  }

  observe() {
    this.indexVideos();
    this.observer = new MutationObserver(() => this.indexVideos());
    this.observer.observe(document.documentElement, { childList: true, subtree: true });
  }

  indexVideos() {
    for (const video of document.querySelectorAll("video")) {
      if (!this.entries.has(video)) {
        this.entries.set(video, {
          video,
          state: "ready",
          sampler: null,
          reportId: null,
          report: null
        });
      }
    }
  }

  scanVisibleVideos() {
    this.indexVideos();
    for (const entry of this.entries.values()) {
      if (entry.state === "ready" && isVisible(entry.video)) {
        this.startScan(entry);
      }
    }
  }

  startScan(entry) {
    entry.state = "scanning";
    entry.sampler = createPageVideoSampler(entry.video, {
      sourceLabel: document.title || location.hostname,
      onRisk: (events) => this.overlay.show(entry.video, events),
      onReport: async (report) => {
        entry.report = report;
        entry.reportId = await saveReport(report);
        entry.state = "complete";
        if (report.severity !== "safe") {
          this.overlay.show(entry.video, report.segments, entry.reportId);
          if (this.settings.dimOnRisk) this.overlay.dim(entry.video);
          if (this.settings.pauseOnRisk) entry.video.pause();
        }
      }
    });
    entry.sampler.start();
  }

  updateSettings(settings) {
    this.settings = settings;
  }

  applyRiskAction(payload = {}) {
    this.indexVideos();
    const settings = payload.settings || this.settings;
    const entry = [...this.entries.values()].find((candidate) => isVisible(candidate.video)) ||
      [...this.entries.values()][0];
    if (!entry) return;

    this.overlay.updateSettings(settings);
    this.overlay.show(entry.video, [], payload.reportId);
    if (settings.dimOnRisk) this.overlay.dim(entry.video);
    if (settings.pauseOnRisk) entry.video.pause();
  }

  status() {
    const entries = [...this.entries.values()];
    const reports = entries.filter((entry) => entry.reportId);
    return {
      videos: entries.length,
      scanning: entries.filter((entry) => entry.state === "scanning").length,
      complete: entries.filter((entry) => entry.state === "complete").length,
      latestReportId: reports.length ? reports[reports.length - 1].reportId : null
    };
  }
}

function isVisible(video) {
  const rect = video.getBoundingClientRect();
  return rect.width > 120 && rect.height > 90 && rect.bottom > 0 && rect.right > 0 &&
    rect.top < window.innerHeight && rect.left < window.innerWidth;
}
