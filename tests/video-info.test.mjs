import test from "node:test";
import assert from "node:assert/strict";
import { openSync, readSync, closeSync, statSync } from "node:fs";
import { hasVideoHeader } from "../src/mp4.ts";
import { inspectTracks } from "../src/video-info.ts";

test("gallery accepts the demo MP4 header and rejects truncated or unrelated files", () => {
  const path = new URL("../assets/senja.mp4", import.meta.url);
  const fd = openSync(path, "r");
  const bytes = Buffer.alloc(12);
  try {
    readSync(fd, bytes);
  } finally {
    closeSync(fd);
  }
  assert.equal(hasVideoHeader(bytes, statSync(path).size), true);
  assert.equal(hasVideoHeader(bytes.subarray(0, 8), 100), false);
  assert.equal(hasVideoHeader(bytes, 12), false);
  assert.equal(hasVideoHeader(Buffer.alloc(12), 100), false);
  bytes.writeUInt32BE(200);
  assert.equal(hasVideoHeader(bytes, 100), false);
});
test("show only available metadata from a supported video track", () => {
  const track = {
    size: { width: 1920, height: 1080 },
    frameRate: 29.97003,
    mimeType: "video/avc",
  };
  const unsupported = { ...track, isSupported: false };
  assert.ok(inspectTracks([]).error);
  assert.ok(inspectTracks([unsupported]).error);
  assert.deepEqual(inspectTracks([unsupported, track]).details, [
    "1920 × 1080",
    "29.97 fps",
    "H.264",
  ]);
  assert.deepEqual(
    inspectTracks([{ ...track, frameRate: -1, mimeType: null }]).details,
    ["1920 × 1080"],
  );
});
