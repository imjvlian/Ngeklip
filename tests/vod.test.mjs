import assert from "node:assert/strict";
import test from "node:test";
import {
  resolveYouTube,
  parseTimestamp,
  validateRanges,
  localTrim,
  youtubeProvider,
  checkCapability,
  vodErrors,
} from "../src/vod.ts";
import { projectSchema, initialStyle } from "../src/clip.ts";
import { outputDuration, outputToPrimary } from "../src/video-layers.ts";
const id = "jNQXAC9IVRw";
const link = "https://youtu.be/" + id;
const ref = resolveYouTube(link);
const ranges = [
  { startMs: 500, endMs: 2000 },
  { startMs: 3000, endMs: 4500 },
];
test("only a single canonical YouTube video survives sharing parameters", () => {
  for (const url of [
    link + "?si=secret",
    "https://www.youtube.com/watch?v=" + id + "&list=token#t=30",
    "https://m.youtube.com/shorts/" + id,
    "https://youtube.com/embed/" + id,
  ]) {
    assert.deepEqual(resolveYouTube(url), {
      provider: "youtube",
      providerVideoId: id,
      canonicalUrl: "https://www.youtube.com/watch?v=" + id,
    });
  }
  for (const url of [
    link + "/other",
    link + "?v=" + id,
    "https://youtube.com/watch?v=" + id + "&v=" + id,
    "https://youtube.com/playlist?list=abc",
    "https://youtube.com.example.org/watch?v=" + id,
    "https://user@youtube.com/watch?v=" + id,
    "http://youtu.be/" + id,
    "https://youtu.be/bad",
  ]) {
    assert.throws(() => resolveYouTube(url));
  }
});
test("oEmbed receives a canonical URL without credentials and discards HTML", async () => {
  const calls = [];
  const provider = youtubeProvider(async (url, opts) => {
    calls.push([url, opts]);
    return {
      status: 200,
      json: async () => ({
        title: "Test",
        author_name: "Studio",
        html: "unexpected",
        thumbnail_url: "https://elsewhere.example/test.jpg",
      }),
    };
  });
  const video = await provider.resolve(link + "?si=secret");
  const info = await provider.getMetadata(video, new AbortController().signal);
  assert.deepEqual(info, {
    title: "Test",
    channelName: "Studio",
    thumbnailUrl: undefined,
  });
  assert.equal(
    calls[0][0],
    "https://www.youtube.com/oembed?format=json&url=" +
      encodeURIComponent(ref.canonicalUrl),
  );
  assert.equal(calls[0][1].credentials, "omit");
  assert.equal(calls[0][1].redirect, "error");
  const cap = await provider.getMediaCapability(video);
  assert.throws(() => checkCapability(video, cap, ranges), {
    message: vodErrors.disabled,
  });
  await assert.rejects(provider.prepareSelectedRange(video, ranges[0], "job"), {
    message: vodErrors.disabled,
  });
  assert.equal(calls.length, 1);
});
test("metadata errors stay separate from access to local files", async () => {
  for (const [status, code] of [
    [401, "unavailable"],
    [403, "unavailable"],
    [404, "unavailable"],
    [429, "limited"],
    [500, "metadata"],
    [200, "metadata"],
  ]) {
    const p = youtubeProvider(async () => ({ status, json: async () => ({}) }));
    await assert.rejects(p.getMetadata(ref, new AbortController().signal), {
      message: vodErrors[code],
    });
  }
});
test("timestamp precision and duration constraints", () => {
  assert.equal(parseTimestamp("01:02:03.450"), 3723450);
  assert.equal(parseTimestamp("1:05,2"), 65200);
  for (const x of ["", "-1", "01:61", "01:60:00", "02:01.1234"])
    assert.throws(() => parseTimestamp(x));
  for (const list of [
    [],
    [...ranges].reverse(),
    [ranges[0], ranges[0]],
    [{ startMs: 0, endMs: 0 }],
    Array(65).fill(ranges[0]),
  ])
    assert.throws(() => validateRanges(list));
  assert.throws(() => localTrim({ ref, ranges }, 4499));
});
test("mock grants require explicit reference, expiry and duration limit", () => {
  const cap = {
    provider: "youtube",
    canRetrieveSelectedRanges: true,
    authorizationReference: "approved-test",
    expiresAt: "2099-01-01T00:00:00Z",
    maxRangeDurationMs: 1500,
  };
  checkCapability(ref, cap, ranges, 5000);
  for (const patch of [
    { provider: "twitch" },
    { expiresAt: "invalid" },
    { expiresAt: "2000-01-01" },
    { authorizationReference: "" },
    { maxRangeDurationMs: 1499 },
  ])
    assert.throws(() => checkCapability(ref, { ...cap, ...patch }, ranges));
});
test("local MP4 retains the reference and skips unselected source frames", () => {
  const doc = projectSchema.parse({
    ...initialStyle,
    uri: "local:owned.mp4",
    duration: 5000,
    ...localTrim({ ref, ranges }, 5000),
  });
  assert.deepEqual(doc.vod, ref);
  assert.equal(outputDuration(doc), 3000);
  assert.equal(outputToPrimary(doc, 1500), 3000);
  assert.equal(
    projectSchema.safeParse({
      ...doc,
      vod: { ...ref, canonicalUrl: link + "?secret" },
    }).success,
    false,
  );
});
