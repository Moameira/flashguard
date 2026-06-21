# FlashGuard

FlashGuard is a Chrome Manifest V3 extension that scans video for flash patterns associated with photosensitive seizure risk. It is designed as a portfolio-grade engineering project: the core detection logic is separated from browser plumbing, the UI avoids alarmist visual effects, and the README is explicit about what this simplified implementation can and cannot prove.

FlashGuard is not a medical or broadcast-certification tool. It is a browser-side educational implementation inspired by WCAG 2.3.1 / 2.3.2 and the broadcast-industry Harding test family.

## What It Does

- Samples the visible tab for 15 seconds from the current moment using Chrome tab capture in an offscreen extension document, which makes the main flow work on real sites such as YouTube where direct video-pixel access is often blocked.
- Detects visible page `<video>` elements as a secondary same-origin path and can also scan an uploaded video from the popup.
- Validates uploads with a size limit, duration limit, extension allow-list, video-container header checks, and explicit archive-signature rejection so renamed ZIP/RAR/7z files are blocked before scanning.
- Samples frames into a coarse canvas grid so analysis is based on screen-area estimates rather than full-resolution pixels.
- Runs flash analysis in a Web Worker to keep page and extension UI responsive.
- Tracks both general luminance flashes and saturated red flashes.
- Classifies one-second windows as safe, caution, or risk.
- Opens a full report tab with timestamps, severity, threshold family, flash count, and estimated affected area.
- Shows a calm warning overlay on risky page video. Dimming and pausing are available settings.
- Adds Watch Mode for longer viewing sessions: it samples the current tab at a lighter rate, checks rolling one-second windows, and stops immediately if a risk segment appears.

## Standards Implemented

The threshold logic lives in `src/core/threshold-classifier.js`, `src/core/luminance-analysis.js`, and `src/core/red-flash-analysis.js`.

FlashGuard uses the WCAG definition of:

- More than three flashes in any one-second period as the frequency concern.
- General flash transitions as opposing relative-luminance changes of at least `0.10`, where the darker state is below `0.80`.
- Red flash transitions as opposing transitions involving saturated red, approximated with `R / (R + G + B) >= 0.8`.
- A `25%` area threshold within a 10-degree visual field as the risk cutoff.

Primary references:

- W3C, Understanding WCAG Success Criterion 2.3.1: Three Flashes or Below Threshold: https://www.w3.org/WAI/WCAG21/Understanding/three-flashes-or-below-threshold.html
- WCAG 2.1, Success Criterion 2.3.1: https://www.w3.org/TR/WCAG21/#three-flashes-or-below-threshold

## Architecture

```text
src/core/       Sampling summaries, luminance math, red-flash logic, classification
src/worker/     Worker entry point for scan sessions
src/content/    Page video discovery, same-origin video sampling, and warning overlay
src/popup/      Extension popup, settings, uploaded-video scanning
src/offscreen/  Background-held tab capture scanner for quick scans and Watch Mode
src/report/     Full report page and custom canvas timeline
src/shared/     Storage, messages, icons, formatting helpers
tools/          Browser-generated test patterns
tests/          Node tests for core analysis behavior
```

## Design System

The visual direction is a book-like clinical reference rather than a shiny dashboard: darker warm paper, ink typography, ruled divisions, and small measured labels. Design tokens are defined first in `src/styles/tokens.css`.

Severity colors are restrained:

- Safe: muted sage
- Caution: amber clay
- Risk: deep cranberry, never animated or flashing
- Data: petrol blue for luminance timeline marks

## Local Development

1. Open Chrome and go to `chrome://extensions`.
2. Enable Developer mode.
3. Choose Load unpacked.
4. Select this project folder.
5. Open a page with video, then use the FlashGuard popup to run a 15-second visible-tab scan, start Watch Mode, or upload a video file.
6. Stay on the video tab while scanning. The scan runs offscreen, so the popup can close.

Run the core tests with:

```sh
npm test
```

No build step is required. The extension uses plain JavaScript modules.

## Test Patterns

Open `tools/generate-test-patterns.html` directly in Chrome to display three synthetic patterns:

- A safe moving control pattern.
- A large-area black/white flash pattern.
- A large-area saturated red flash pattern.

These are generated in the browser so the repository stays light and does not commit binary video files.

Click one pattern's start button, then run the popup's 15-second scan. The fixture page is self-contained, so it works from disk without a local server. Chrome may require enabling "Allow access to file URLs" for the extension if you want content-script video detection on this file page, but the visible-tab scan does not rely on that content script.

## Upload Safety

Uploaded files are limited to `250 MB` and `10 minutes`. FlashGuard does not trust the file extension or browser MIME type alone. It reads the first bytes of the file and only accepts known MP4/MOV, WebM, or OGG container signatures. ZIP, RAR, 7z, and gzip signatures are blocked even if the file has been renamed with a video extension.

## Limitations

- This is a simplified Harding-style analysis, not the full broadcast-industry Harding FPA process.
- Direct page-video scanning can fail on cross-origin or DRM-protected video when the browser prevents canvas pixel reads. The main 15-second visible-tab scan is intended to work around that limitation for user-triggered checks.
- A 15-second sample is an early warning, not a guarantee that a later part of a long video is safe.
- Watch Mode is the practical long-video answer: it monitors what is actually being shown instead of trying to pre-certify a full remote stream.
- Chrome does not allow tab capture on internal pages such as `chrome://extensions` or the Chrome Web Store.
- Offscreen capture requires Chrome 116 or newer because service-worker stream IDs are consumed by an offscreen document.
- Default sampling is `30 Hz`, so very high-frequency flashing can be under-sampled. The implementation is best understood as a practical browser-side detector, not a definitive compliance verdict across the full `3 Hz` to `50 Hz` historical concern range.
- The area calculation uses a coarse grid and whole-frame proportions. A full certification tool would evaluate contiguous flashing regions within the modeled 10-degree visual field more precisely.
- HDR luminance behavior is not fully modeled. FlashGuard assumes browser-provided sRGB canvas pixels.
- Uploaded-video scanning seeks frame-by-frame and is intentionally capped for usability.
- Strict upload validation can reject unusual but technically valid video containers that do not match the supported signatures.

## Portfolio Notes

The project is intentionally organized so reviewers can inspect the important pieces quickly:

- Standards math is isolated and commented in `src/core`.
- Browser permissions and page integration are contained in `manifest.json` and `src/content`.
- Heavy frame processing happens through `src/worker/analysis-worker.js`.
- The UI is custom and restrained, with no generic chart library or default template look.
