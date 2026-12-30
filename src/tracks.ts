import type { ProjectDocument } from "./clip";
import { textLayers, layerPatch } from "./presets.ts";
import {
  outputDuration,
  primaryDuration,
  primaryToOutput,
  outputToPrimary,
  moveItem,
  clipOffset,
} from "./video-layers.ts";

export type TrackGroup =
  "primary" | "clips" | "pip" | "images" | "text" | "source" | "music";
export type Block = {
  group: TrackGroup;
  index: number;
  label: string;
  start: number;
  end: number;
};
export function trackRows(doc: ProjectDocument) {
  const total = outputDuration(doc);
  let cursor = primaryDuration(doc);
  const videos: Block[] = [
    { group: "primary", index: 0, label: "Utama", start: 0, end: cursor },
  ];
  doc.clips?.forEach((clip, index) => {
    const start = cursor;
    cursor += clip.end - clip.start;
    videos.push({
      group: "clips",
      index,
      start,
      end: cursor,
      label: "Klip " + (index + 1),
    });
  });
  const rows: Block[][] = [videos];
  doc.pip?.forEach((p, index) =>
    rows.push([
      {
        group: "pip",
        index,
        label: "PiP " + (index + 1),
        start: p.offset,
        end: p.offset + p.end - p.start,
      },
    ]),
  );
  doc.images?.forEach((p, index) =>
    rows.push([
      {
        group: "images",
        index,
        label: "Gambar " + (index + 1),
        start: p.start,
        end: p.end,
      },
    ]),
  );
  textLayers(doc).forEach((p, index) => {
    const start = primaryToOutput(doc, p.start),
      end = primaryToOutput(doc, p.end);
    if (p.caption && end > start)
      rows.push([
        { group: "text", index, label: "T · " + p.caption, start, end },
      ]);
  });
  rows.push([
    {
      group: "source",
      index: 0,
      label: doc.audio?.source.muted ? "Audio sumber · Bisu" : "Audio sumber",
      start: 0,
      end: total,
    },
  ]);
  const music = doc.audio?.track;
  if (music)
    rows.push([
      {
        group: "music",
        index: 0,
        label: "♫ " + music.name,
        start: music.start,
        end: music.start + music.duration,
      },
    ]);
  return rows;
}

export function shiftBlock(
  doc: ProjectDocument,
  b: Block,
  delta: number,
): { patch: Partial<ProjectDocument>; time: number; index: number } | null {
  const { group, index } = b;
  const duration = b.end - b.start;
  const limit = group === "text" ? primaryDuration(doc) : outputDuration(doc);
  const time = Math.max(
    0,
    Math.min(
      limit - (group === "text" || group === "images" ? duration : 1),
      Math.round(b.start + delta),
    ),
  );
  if (group === "clips" && doc.clips) {
    const center = b.start + duration / 2 + delta;
    let target = index;
    for (const other of trackRows(doc)[0].slice(1)) {
      const mid = (other.start + other.end) / 2;
      if (other.index < index && center < mid) {
        target = other.index;
        break;
      }
      if (other.index > index && center >= mid) target = other.index;
    }
    if (target === index) return null;
    const clips = moveItem(doc.clips, index, target);
    return {
      patch: { clips },
      time: clipOffset({ ...doc, clips }, target),
      index: target,
    };
  }
  if (time === b.start) return null;
  if (group === "images" && doc.images)
    return {
      time,
      index,
      patch: {
        images: doc.images.map((p, i) =>
          i === index ? { ...p, start: time, end: time + duration } : p,
        ),
      },
    };
  if (group === "pip" && doc.pip)
    return {
      time,
      index,
      patch: {
        pip: doc.pip.map((p, i) => (i === index ? { ...p, offset: time } : p)),
      },
    };
  if (group === "music" && doc.audio?.track)
    return {
      time,
      index,
      patch: {
        audio: { ...doc.audio, track: { ...doc.audio.track, start: time } },
      },
    };
  if (group === "text") {
    const start = outputToPrimary(doc, time);
    const end = outputToPrimary(doc, time + duration - 1) + 1;
    return {
      time,
      index,
      patch: layerPatch(
        textLayers(doc).map((p, i) => (i === index ? { ...p, start, end } : p)),
      ),
    };
  }
  return null;
}
