import test from "node:test";
import assert from "node:assert/strict";
import { youtubeEmbed } from "../src/youtube-embed.ts";
import { resolveYouTube } from "../src/vod.ts";

const ref = resolveYouTube("https://youtu.be/aqz-KE-bpKQ?si=private");
test("YouTube embeds use absolute whole seconds and retain the original import range", () => {
  const range = Object.freeze({ start: 61321, end: 64200 });
  const { uri, watch } = youtubeEmbed(ref, range.start, range.end);
  assert.equal(
    uri,
    "https://www.youtube.com/embed/aqz-KE-bpKQ?start=61&end=65&playsinline=1&rel=0&autoplay=1",
  );
  assert.equal(watch, "https://www.youtube.com/watch?v=aqz-KE-bpKQ&t=61s");
  assert.match(youtubeEmbed(ref, 0, 1000).uri, /start=0&end=1&/);
  assert.match(youtubeEmbed(ref, 5100, 5200).uri, /start=5&end=6&/);
});
test("reject unsafe links and invalid ranges before mounting a player", () => {
  for (const pair of [
    [-1, 50],
    [0, 0],
    [3, 2],
    [0, Infinity],
    [NaN, 10],
    [1, 5.5],
  ])
    assert.throws(() => youtubeEmbed(ref, ...pair));
  assert.throws(() =>
    youtubeEmbed({ ...ref, canonicalUrl: "https://example.org" }, 0, 1000),
  );
  assert.throws(() =>
    youtubeEmbed({ ...ref, providerVideoId: "id?start=21" }, 0, 1000),
  );
});
