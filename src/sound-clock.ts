import type { ProjectDocument } from "./clip";
import { clipDuration } from "./timeline.ts";
import { appendedAt, outputToPrimary, primaryElapsed } from "./video-layers.ts";
import { speedMap } from "./speed.ts";

export function soundClock(doc: ProjectDocument, time: number) {
  const extra = appendedAt(doc, time);
  if (extra) {
    const { clip, sourceMs } = extra;
    const rate = speedMap(clip.end - clip.start, clip.speed).stepAt(
      sourceMs - clip.start,
    ).rate;
    return { uri: clip.uri, position: sourceMs, rate };
  }
  const position = outputToPrimary(doc, time);
  const rate = speedMap(clipDuration(doc), doc.speed).stepAt(
    primaryElapsed(doc, position),
  ).rate;
  return { uri: doc.uri, position, rate };
}
