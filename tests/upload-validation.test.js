import test from "node:test";
import assert from "node:assert/strict";
import { validateUploadDuration, validateUploadFile } from "../src/shared/upload-validation.js";

test("upload validation accepts a small MP4-style file header", async () => {
  await assert.doesNotReject(() => validateUploadFile(fakeFile({
    name: "clip.mp4",
    type: "video/mp4",
    bytes: [0x00, 0x00, 0x00, 0x18, 0x66, 0x74, 0x79, 0x70, 0x69, 0x73, 0x6f, 0x6d]
  })));
});

test("upload validation blocks a ZIP file renamed as MP4", async () => {
  await assert.rejects(() => validateUploadFile(fakeFile({
    name: "holiday.mp4",
    type: "video/mp4",
    bytes: [0x50, 0x4b, 0x03, 0x04, 0x14, 0x00]
  })), /ZIP archive/);
});

test("upload validation blocks unsupported extensions", async () => {
  await assert.rejects(() => validateUploadFile(fakeFile({
    name: "payload.zip",
    type: "application/zip",
    bytes: [0x50, 0x4b, 0x03, 0x04]
  })), /MP4, MOV, WebM/);
});

test("upload validation enforces the size limit before reading video metadata", async () => {
  await assert.rejects(() => validateUploadFile(fakeFile({
    name: "large.mp4",
    type: "video/mp4",
    size: 251 * 1024 * 1024,
    bytes: [0x00, 0x00, 0x00, 0x18, 0x66, 0x74, 0x79, 0x70]
  })), /250 MB/);
});

test("upload duration validation enforces the configured cap", () => {
  assert.doesNotThrow(() => validateUploadDuration(60));
  assert.throws(() => validateUploadDuration(11 * 60), /10 minutes/);
});

function fakeFile({ name, type, bytes, size = 4096 }) {
  return {
    name,
    type,
    size,
    slice() {
      return {
        async arrayBuffer() {
          return Uint8Array.from(bytes).buffer;
        }
      };
    }
  };
}
