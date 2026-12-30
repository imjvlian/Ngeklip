import { test } from "node:test";
import assert from "node:assert/strict";
import { resolveYouTube } from "../src/vod.ts";
import {
  downloadClips,
  checkSelection,
  clipErrors,
} from "../src/youtube-clips.ts";
import { outputDuration } from "../src/video-layers.ts";
const ref = resolveYouTube("https://youtu.be/aqz-KE-bpKQ?si=ignored");
const selection = {
  ref,
  ranges: [
    { startMs: 30000, endMs: 33000 },
    { startMs: 40000, endMs: 43000 },
  ],
};
const result = (i) => ({
  status: "ok",
  uri: "local:yt-12345678-1234-1234-1234-12345678901" + i + ".mp4",
  duration: 3030,
});
test("downloaded ranges open as local MP4s with clip-relative clocks and canonical provenance", async () => {
  const calls = [];
  const doc = await downloadClips(
    selection,
    "Senja",
    async (i) => {
      calls.push(i);
      return result(i);
    },
    assert.fail,
    () => false,
  );
  assert.deepEqual(calls, [0, 1]);
  assert.equal(doc.start, 0);
  assert.equal(doc.end, 3000);
  assert.equal(doc.clips[0].uri, result(1).uri);
  assert.equal(outputDuration(doc), 6000);
  assert.deepEqual(doc.vod, ref);
  assert.equal(JSON.stringify(doc).includes("ignored"), false);
});
test("failure, cancellation or invalid duration removes every completed private file", async () => {
  for (const mode of ["failed", "cancelled", "duration"]) {
    const cleaned = [];
    let stopped = false;
    await assert.rejects(
      downloadClips(
        selection,
        "Senja",
        async (i) => {
          if (!i) return result(0);
          if (mode === "failed") return { status: "failed" };
          if (mode === "cancelled") stopped = true;
          return { ...result(i), duration: mode === "duration" ? 45000 : 3000 };
        },
        (uri) => cleaned.push(uri),
        () => stopped,
      ),
      { message: clipErrors[mode] },
    );
    assert.deepEqual(
      cleaned,
      mode === "failed" ? [result(0).uri] : [result(0).uri, result(1).uri],
    );
  }
});
test("reject oversized or forged selections before contacting the downloader", () => {
  assert.throws(() =>
    checkSelection({ ref, ranges: [{ startMs: 0, endMs: 300001 }] }),
  );
  assert.throws(() =>
    checkSelection({
      ref,
      ranges: Array.from({ length: 14 }, (_, i) => ({
        startMs: i * 1000,
        endMs: (i + 1) * 1000,
      })),
    }),
  );
  assert.throws(() =>
    checkSelection({
      ...selection,
      ref: { ...ref, canonicalUrl: "https://other.example/" },
    }),
  );
});
test("never clean up an unrelated local file returned by a malformed bridge", async () => {
  await assert.rejects(
    downloadClips(
      selection,
      "Test",
      async () => ({ ...result(0), uri: "local:private.mp4" }),
      assert.fail,
      () => false,
    ),
    { message: clipErrors.failed },
  );
});
