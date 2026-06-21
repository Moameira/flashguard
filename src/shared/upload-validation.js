import { ANALYSIS_DEFAULTS } from "../core/constants.js";

const ALLOWED_EXTENSIONS = new Set(["mp4", "m4v", "mov", "webm", "ogv", "ogg"]);
const ARCHIVE_SIGNATURES = [
  { name: "ZIP archive", bytes: [0x50, 0x4b, 0x03, 0x04] },
  { name: "empty ZIP archive", bytes: [0x50, 0x4b, 0x05, 0x06] },
  { name: "spanned ZIP archive", bytes: [0x50, 0x4b, 0x07, 0x08] },
  { name: "RAR archive", bytes: [0x52, 0x61, 0x72, 0x21, 0x1a, 0x07] },
  { name: "7z archive", bytes: [0x37, 0x7a, 0xbc, 0xaf, 0x27, 0x1c] },
  { name: "gzip archive", bytes: [0x1f, 0x8b] }
];

export async function validateUploadFile(file) {
  if (!file) {
    throw new Error("Choose a video file first.");
  }

  if (file.size > ANALYSIS_DEFAULTS.maxUploadBytes) {
    throw new Error(`Upload limit is ${formatMegabytes(ANALYSIS_DEFAULTS.maxUploadBytes)}.`);
  }

  const extension = extensionOf(file.name);
  if (!ALLOWED_EXTENSIONS.has(extension)) {
    throw new Error("Upload accepts MP4, MOV, WebM, OGV, or OGG video files.");
  }

  const header = new Uint8Array(await file.slice(0, 64).arrayBuffer());
  const archive = ARCHIVE_SIGNATURES.find((signature) => startsWith(header, signature.bytes));
  if (archive) {
    throw new Error(`${archive.name} files are blocked, even if renamed as video.`);
  }

  if (!looksLikeSupportedVideo(header, extension)) {
    throw new Error("The file header does not look like a supported video container.");
  }

  return true;
}

export function validateUploadDuration(durationSeconds) {
  if (!Number.isFinite(durationSeconds) || durationSeconds <= 0) {
    throw new Error("Chrome could not read the video duration.");
  }

  const durationMs = durationSeconds * 1000;
  if (durationMs > ANALYSIS_DEFAULTS.maxUploadDurationMs) {
    throw new Error(`Uploaded videos are limited to ${formatMinutes(ANALYSIS_DEFAULTS.maxUploadDurationMs)}.`);
  }
}

export function extensionOf(name = "") {
  const parts = name.toLowerCase().split(".");
  return parts.length > 1 ? parts[parts.length - 1] : "";
}

function looksLikeSupportedVideo(header, extension) {
  if (isMp4Family(header)) return ["mp4", "m4v", "mov"].includes(extension);
  if (startsWith(header, [0x1a, 0x45, 0xdf, 0xa3])) return extension === "webm";
  if (startsWithAscii(header, "OggS")) return extension === "ogv" || extension === "ogg";
  return false;
}

function isMp4Family(header) {
  return header.length >= 12 &&
    asciiAt(header, 4, 4) === "ftyp";
}

function startsWith(header, bytes) {
  return bytes.every((byte, index) => header[index] === byte);
}

function startsWithAscii(header, text) {
  return asciiAt(header, 0, text.length) === text;
}

function asciiAt(header, start, length) {
  return String.fromCharCode(...header.slice(start, start + length));
}

function formatMegabytes(bytes) {
  return `${Math.round(bytes / 1024 / 1024)} MB`;
}

function formatMinutes(ms) {
  return `${Math.round(ms / 60000)} minutes`;
}
