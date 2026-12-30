import type { Track } from "./audio";
import type { ProjectDocument } from "./clip";
import { clipDuration, sections, splitAt } from "./timeline.ts";
import {
  clipLength,
  outputToPrimary,
  primaryDuration,
} from "./video-layers.ts";
import { speedMap } from "./speed.ts";

export function visibleBeats(track: Track | undefined, total: number) {
  if (!track?.beats || track.beatsHidden) return [];
  const from = track.inPoint ?? 0;
  const until = Math.min(
    track.outPoint ?? track.duration,
    from + total - track.start,
  );
  return track.beats
    .filter((at) => at >= from && at < until)
    .map((at) => track.start + at - from);
}

// Splitting adds handles without restoring deleted ranges or changing playback.
export function beatCuts(
  doc: ProjectDocument,
  beats: number[],
  every: 1 | 2 | 4,
) {
  let segments = sections(doc);
  const initial = segments.length;
  const end = primaryDuration(doc);
  let truncated = false;
  for (let i = 0; i < beats.length; i += every) {
    const time = beats[i];
    if (time >= end) break;
    const ms = outputToPrimary(doc, time);
    if (!segments.some((p) => p.start < ms && ms < p.end)) continue;
    if (segments.length >= 64) {
      truncated = true;
      break;
    }
    const next = splitAt({ ...doc, segments }, ms);
    if (next) segments = next;
  }
  return { segments, count: segments.length - initial, truncated };
}

// Move joins earlier by trimming tails only. Preserve clip order, gaps and the last clip.
export function alignJoins(doc: ProjectDocument, beats: number[]) {
  const clips = doc.clips?.slice() ?? [];
  let next = doc;
  let count = 0,
    offset = 0;
  for (let i = 0; i < clips.length; i++) {
    const primary = i === 0;
    const parts = sections(next);
    const part = primary ? parts[parts.length - 1] : clips[i - 1];
    const length = primary ? clipDuration(next) : part.end - part.start;
    const speed = primary ? doc.speed : clips[i - 1].speed;
    const before = primary ? primaryDuration(next) : clipLength(clips[i - 1]);
    const stop = offset + before;
    let target = stop;
    for (const beat of beats) {
      if (beat > stop) break;
      if (beat >= offset + 200 && stop - beat <= 500) target = beat;
    }
    if (target < stop) {
      const trim = Math.round(((stop - target) * length) / before);
      const end = part.end - trim;
      if (
        trim > 0 &&
        end - part.start >= 100 &&
        Math.abs(speedMap(length - trim, speed).duration - (target - offset)) <=
          1
      ) {
        if (primary) {
          if (next.segments)
            next = {
              ...next,
              segments: [...parts.slice(0, -1), { start: part.start, end }],
            };
          else next = { ...next, end };
        } else clips[i - 1] = { ...clips[i - 1], end };
        count++;
      }
    }
    offset += primary ? primaryDuration(next) : clipLength(clips[i - 1]);
  }
  return { count, patch: { clips, end: next.end, segments: next.segments } };
}
