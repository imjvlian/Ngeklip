import type { Block, TrackGroup } from "./tracks";
import type { ProjectDocument } from "./clip";
import type { Section } from "./editor-groups";
import { splitAt } from "./timeline.ts";
import { outputToPrimary, outputDuration } from "./video-layers.ts";
import { motion, trimmedSpeed } from "./auto-clip.ts";
import { speedMap } from "./speed.ts";
import { textLayers, layerPatch, freshLayer } from "./presets.ts";
import { speechPlan } from "./transcript.ts";
import { currentSubtitles } from "./subtitles.ts";

export type QuickTool = Section | "Gerak";
export const shortcuts: Record<TrackGroup, readonly QuickTool[]> = {
  primary: ["Potong", "Bingkai", "Warna", "Kecepatan", "Gerak"],
  clips: ["Susun", "Bingkai", "Warna", "Kecepatan", "Gerak"],
  pip: ["Bingkai", "Masker", "Latar", "Warna", "Gerak"],
  images: ["Gambar", "Gerak"],
  effects: ["Efek"],
  text: ["Tulis", "Gaya", "Lapisan", "Gerak"],
  music: ["Mixer", "Waktu", "Beat"],
  source: ["Mixer", "Transkrip"],
  subtitles: ["Subtitle", "Animasi"],
};

export function focusBlock(block: Block, total: number, limit: number) {
  const duration = Math.max(1, Math.min(block.end, total) - block.start);
  const zoom = Math.max(1, Math.min(limit, (total * 0.75) / duration));
  const span = total / zoom;
  return {
    zoom,
    start: Math.max(
      0,
      Math.min(total - span, block.start - (span - duration) / 2),
    ),
  };
}

// The same binary search serves frame-by-frame scrubbing and navigation on long transcripts.
export function nearBoundary(sorted: number[], now: number, direction: 1 | -1) {
  let lo = 0,
    hi = sorted.length;
  while (lo < hi) {
    const mid = (lo + hi) >>> 1;
    if (sorted[mid] < now || (direction === 1 && sorted[mid] === now))
      lo = mid + 1;
    else hi = mid;
  }
  return sorted[direction === 1 ? lo : lo - 1];
}
export function scrubPoint(
  ms: number,
  sorted: number[],
  tolerance: number,
  total: number,
) {
  const time = Math.min(total - 1, Math.max(0, Math.round(ms)));
  if (!tolerance) return { time };
  const left = nearBoundary(sorted, time + 1, -1),
    right = nearBoundary(sorted, time - 1, 1);
  const anchor =
    left === undefined || (right !== undefined && right - time < time - left)
      ? right
      : left;
  return anchor !== undefined &&
    Math.abs(anchor - time) <= Math.min(250, tolerance)
    ? { time: Math.min(total - 1, anchor), guide: anchor }
    : { time };
}

function cutVideo(doc: ProjectDocument, patch: Partial<ProjectDocument>) {
  if (!doc.transcript && !doc.subtitles) return patch;
  // Re-key only live annotations when the cut keeps the same source order and duration.
  try {
    const before = speechPlan(doc),
      after = speechPlan({ ...doc, ...patch });
    if (before.duration === after.duration && after.timeline.length <= 16000) {
      for (const field of ["transcript", "subtitles"] as const) {
        const value = doc[field];
        if (
          !value ||
          value.timeline !== before.timeline ||
          value.duration !== before.duration
        )
          continue;
        if (field === "subtitles")
          patch.subtitles = { ...doc.subtitles!, timeline: after.timeline };
        else
          patch.transcript = { ...doc.transcript!, timeline: after.timeline };
      }
    }
  } catch {
    /* Existing timeline validation will flag stale annotations. */
  }
  return patch;
}

export function splitBlock(
  doc: ProjectDocument,
  block: Block,
  at: number,
): Partial<ProjectDocument> | null {
  const { start, end, group, index } = block;
  if (
    !Number.isSafeInteger(at) ||
    at <= start ||
    at >= end ||
    at >= outputDuration(doc)
  )
    return null;
  const elapsed = at - start,
    duration = end - start;
  if (group === "primary") {
    const segments = splitAt(doc, outputToPrimary(doc, at));
    return segments ? cutVideo(doc, { segments }) : null;
  }
  if (group === "clips") {
    const clips = doc.clips?.slice(),
      clip = clips?.[index];
    if (!clips || !clip || clips.length >= 12) return null;
    const length = clip.end - clip.start;
    const estimate = speedMap(length, clip.speed).toSource(elapsed);
    // A one millisecond source shift can avoid rounding both pieces up.
    for (const cut of [estimate, estimate - 1, estimate + 1]) {
      if (cut <= 0 || cut >= length) continue;
      const first = trimmedSpeed(clip.speed, length, 0, cut);
      const last = trimmedSpeed(clip.speed, length, cut, length);
      // Prevent independent rounding on both sides of a speed curve moving later tracks.
      const left = speedMap(cut, first).duration;
      if (
        Math.abs(left - elapsed) > 1 ||
        left + speedMap(length - cut, last).duration !== duration
      )
        continue;
      clips.splice(
        index,
        1,
        {
          ...clip,
          end: clip.start + cut,
          speed: first,
          transform: motion(clip.transform, 0, left, duration),
        },
        {
          ...clip,
          start: clip.start + cut,
          entry: undefined,
          speed: last,
          transform: motion(clip.transform, left, duration, duration),
        },
      );
      return cutVideo(doc, { clips });
    }
    return null;
  }
  if (group === "images") {
    const images = doc.images?.slice(),
      item = images?.[index];
    if (!images || !item || images.length >= 6) return null;
    images.splice(index, 1, { ...item, end: at }, { ...item, start: at });
    return { images };
  }
  if (group === "effects") {
    const effects = doc.effects?.slice(),
      item = effects?.[index];
    if (!effects || !item || effects.length >= 32) return null;
    effects.splice(index, 1, { ...item, end: at }, { ...item, start: at });
    return { effects };
  }
  if (group === "pip") {
    const pip = doc.pip?.slice(),
      item = pip?.[index];
    if (!pip || !item || pip.length >= 2) return null;
    pip.splice(
      index,
      1,
      {
        ...item,
        end: item.start + elapsed,
        duration: item.duration ?? item.end,
        transform: motion(item.transform, 0, elapsed, duration)!,
      },
      {
        ...item,
        start: item.start + elapsed,
        offset: at,
        transform: motion(item.transform, elapsed, duration, duration)!,
      },
    );
    return { pip };
  }
  if (group === "text") {
    const layers = textLayers(doc).slice(),
      item = layers[index];
    if (!item || layers.length >= 32) return null;
    layers.splice(
      index,
      1,
      { ...item, timing: "output", start, end: at },
      { ...item, timing: "output", id: freshLayer(doc).id, start: at, end },
    );
    return layerPatch(layers);
  }
  if (group === "subtitles") {
    const track = currentSubtitles(doc);
    if (!track || track.cues.length >= 40000) return null;
    const cues = track.cues.slice(),
      words = cues[index][2].trim().split(/\s+/u);
    if (words.length < 2) return null;
    const i = Math.max(
      1,
      Math.min(
        words.length - 1,
        Math.round((words.length * elapsed) / duration),
      ),
    );
    cues.splice(
      index,
      1,
      [start, at, words.slice(0, i).join(" ")],
      [at, end, words.slice(i).join(" ")],
    );
    return { subtitles: { ...track, cues } };
  }
  return null;
}
