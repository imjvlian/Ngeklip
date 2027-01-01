import { vodReference, type VODReference } from "./vod.ts";

export function youtubeEmbed(
  ref: VODReference,
  startMs: number,
  endMs: number,
) {
  const { canonicalUrl, providerVideoId } = vodReference.parse(ref);
  if (
    !Number.isSafeInteger(startMs) ||
    !Number.isSafeInteger(endMs) ||
    startMs < 0 ||
    endMs <= startMs
  )
    throw new RangeError("Invalid clip");
  const start = Math.floor(startMs / 1000),
    end = Math.ceil(endMs / 1000);
  return {
    uri:
      "https://www.youtube.com/embed/" +
      providerVideoId +
      "?start=" +
      start +
      "&end=" +
      end +
      "&playsinline=1&rel=0&autoplay=1",
    watch: canonicalUrl + "&t=" + start + "s",
  };
}
