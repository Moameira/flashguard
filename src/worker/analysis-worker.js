import { ScanSession } from "../core/scan-session.js";

let session = null;

self.addEventListener("message", (event) => {
  const { type, payload } = event.data || {};

  if (type === "start") {
    session = new ScanSession(payload?.options);
    self.postMessage({ type: "started" });
    return;
  }

  if (type === "frame") {
    if (!session) return;
    const events = session.ingestFrame(payload.frame);
    if (events.length) {
      self.postMessage({ type: "events", payload: { events } });
    }
    return;
  }

  if (type === "finish") {
    if (!session) return;
    const report = session.finish(payload?.meta);
    self.postMessage({ type: "report", payload: { report } });
    session = null;
  }
});
