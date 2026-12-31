import { audioTracks, withTracks } from "./audio.ts";
import { speedMap } from "./speed.ts";
import { adjustCue, currentSubtitles } from "./subtitles.ts";
import type { ProjectDocument } from "./clip";
import { clipDuration, sections } from "./timeline.ts";
import { outputDuration } from "./video-layers.ts";
import { layerPatch, textLayers } from "./presets.ts";
import {
  timelineRows,
  shiftBlock,
  retimeEffect,
  type Block,
} from "./tracks.ts";

export type Handle = "start" | "end" | "move";
export type WindowRange = { zoom: number; start: number };
const clamp = (n: number, min: number, max: number) =>
  Math.max(min, Math.min(max, n));

export function zoomWindow(
  view: WindowRange,
  total: number,
  zoom: number,
  anchor: number,
  focus = anchor,
  maximum = 16,
): WindowRange {
  const next = clamp(zoom, 1, maximum);
  const at = view.start + (total * anchor) / view.zoom;
  return {
    zoom: next,
    start: clamp(at - (total * focus) / next, 0, total - total / next),
  };
}
export function snapTime(value: number, points: number[], tolerance: number) {
  let best = value,
    distance = Infinity;
  for (const point of points) {
    const gap = Math.abs(value - point);
    if (gap <= tolerance && gap < distance) {
      distance = gap;
      best = point;
    }
  }
  return Math.round(best);
}

export function trimBlock(
  doc: ProjectDocument,
  b: Block,
  edge: "start" | "end",
  target: number,
) {
  const { group, index } = b;
  const left = edge === "start";
  const total = outputDuration(doc);
  const delta = Math.round(target - b[edge]);
  let patch: Partial<ProjectDocument>;
  let start = b.start,
    end = b.end;
  if (group === "subtitles") {
    const track = currentSubtitles(doc);
    if (!track?.cues[index]) return null;
    const cues = track.cues.slice();
    cues[index] = adjustCue(track, index, left ? 0 : 1, delta);
    [start, end] = cues[index];
    patch = { subtitles: { ...track, cues } };
  } else if (group === "primary" || group === "clips") {
    const parts = sections(doc);
    const primary = group === "primary";
    const part = primary ? parts[index] : doc.clips?.[index];
    if (!part) return null;
    const min = primary ? (parts[index - 1]?.end ?? 0) : 0;
    const max = primary
      ? (parts[index + 1]?.start ?? doc.duration)
      : doc.clips![index].duration;
    const length = primary ? clipDuration(doc) : part.end - part.start;
    const map = speedMap(length, primary ? doc.speed : doc.clips![index].speed);
    const sourceDelta = Math.round((delta * length) / map.duration);
    const source = {
      start: left
        ? clamp(part.start + sourceDelta, min, part.end - 1)
        : part.start,
      end: left ? part.end : clamp(part.end + sourceDelta, part.start + 1, max),
    };
    // A video trim closes the gap. Other tracks retain their output coordinates.
    if (primary) {
      if (doc.segments) {
        const segments = parts.map((p, i) =>
          i === index ? { ...p, ...source } : p,
        );
        patch = {
          segments,
          start: Math.min(doc.start, segments[0].start),
          end: Math.max(doc.end, segments.at(-1)!.end),
        };
      } else patch = source;
    } else
      patch = {
        clips: doc.clips!.map((p, i) =>
          i === index ? { ...p, ...source } : p,
        ),
      };
    const updated = timelineRows({ ...doc, ...patch })[0].find(
      (p) => p.group === group && p.index === index,
    )!;
    start = updated.start;
    end = updated.end;
  } else {
    const pip = group === "pip" ? doc.pip?.[index] : undefined;
    const music = group === "music" ? audioTracks(doc.audio)[index] : undefined;
    const from = pip?.start ?? music?.inPoint ?? 0;
    const span = pip ? (pip.duration ?? pip.end) : music?.duration;
    const min = span === undefined ? 0 : Math.max(0, start - from);
    const max =
      span === undefined ? total : Math.min(total, start + span - from);
    if (left) start = clamp(b.start + delta, min, Math.min(total, end) - 1);
    else if (max <= start) return null;
    else end = clamp(b.end + delta, start + 1, max);
    if (group === "text")
      patch = layerPatch(
        textLayers(doc).map((p, i) =>
          i === index ? { ...p, timing: "output", start, end } : p,
        ),
      );
    else if (group === "effects") {
      const updated = retimeEffect(doc, index, start, end);
      if (!updated) return null;
      patch = updated;
    } else if (group === "images" && doc.images)
      patch = {
        images: doc.images.map((p, i) =>
          i === index ? { ...p, start, end } : p,
        ),
      };
    else if (pip)
      patch = {
        pip: doc.pip!.map((p, i) =>
          i === index
            ? {
                ...p,
                offset: start,
                start: from + start - b.start,
                end: from + end - b.start,
                duration: p.duration ?? p.end,
              }
            : p,
        ),
      };
    else if (music && doc.audio)
      patch = {
        audio: withTracks(
          doc.audio,
          audioTracks(doc.audio).map((t, i) =>
            i === index
              ? {
                  ...music,
                  start,
                  inPoint: from + start - b.start,
                  outPoint: from + end - b.start,
                }
              : t,
          ),
        ),
      };
    else return null;
  }
  if (start === b.start && end === b.end) return null;
  return { patch, index, start, end, time: left ? start : end - 1 };
}

export function editBlock(
  doc: ProjectDocument,
  b: Block,
  handle: Handle,
  delta: number,
  points: number[],
  tolerance: number,
) {
  if (handle !== "move") {
    const target = snapTime(b[handle] + delta, points, tolerance);
    return trimBlock(doc, b, handle, target);
  }
  let shift = Math.round(delta);
  if (b.group !== "clips") {
    let best = Infinity;
    for (const t of points) {
      for (const d of [t - b.start, t - b.end]) {
        const gap = Math.abs(delta - d);
        if (gap <= tolerance && gap < best) {
          shift = d;
          best = gap;
        }
      }
    }
  }
  const result = shiftBlock(doc, b, shift);
  return result
    ? { ...result, start: result.time, end: result.time + b.end - b.start }
    : null;
}
