import type { ProjectDocument, TextLayer } from "./clip";
import { audioTracks, withTracks, trackLength } from "./audio.ts";
import { sections } from "./timeline.ts";
import { textLayers, layerPatch } from "./presets.ts";
import {
  outputDuration,
  primaryDuration,
  primaryToOutput,
  moveItem,
  clipOffset,
  clipLength,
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
export function captionRange(doc: ProjectDocument, layer: TextLayer) {
  return layer.timing === "output"
    ? { start: layer.start, end: layer.end }
    : {
        start: primaryToOutput(doc, layer.start),
        end: primaryToOutput(doc, layer.end),
      };
}
export function trackRows(doc: ProjectDocument) {
  const total = outputDuration(doc);
  let cursor = primaryDuration(doc);
  const videos: Block[] = [
    { group: "primary", index: 0, label: "Utama", start: 0, end: cursor },
  ];
  doc.clips?.forEach((clip, index) => {
    const start = cursor;
    cursor += clipLength(clip);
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
    const { start, end } = captionRange(doc, p);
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
  for (const [index, music] of audioTracks(doc.audio).entries())
    rows.push([
      {
        group: "music",
        index,
        label: (music.kind === "voice" ? "Suara · " : "♫ ") + music.name,
        start: music.start,
        end: music.start + trackLength(music),
      },
    ]);
  return rows;
}

// Keep the primary source as one group for reordering, but expose each cut for trimming.
export function timelineRows(doc: ProjectDocument) {
  const rows = trackRows(doc);
  let cursor = 0;
  const parts = sections(doc).map((s, index): Block => {
    const start = cursor;
    cursor = primaryToOutput(doc, s.end);
    return {
      group: "primary",
      index,
      label: doc.segments ? "Bagian " + (index + 1) : "Utama",
      start,
      end: cursor,
    };
  });
  rows[0] = [...parts, ...rows[0].slice(1)];
  return rows;
}

export function shiftBlock(
  doc: ProjectDocument,
  b: Block,
  delta: number,
): { patch: Partial<ProjectDocument>; time: number; index: number } | null {
  const { group, index } = b;
  const duration = b.end - b.start;
  const limit = outputDuration(doc);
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
  if (group === "music" && doc.audio && audioTracks(doc.audio)[index])
    return {
      time,
      index,
      patch: {
        audio: withTracks(
          doc.audio,
          audioTracks(doc.audio).map((t, i) =>
            i === index ? { ...t, start: time } : t,
          ),
        ),
      },
    };
  if (group === "text") {
    const start = time,
      end = time + duration;
    return {
      time,
      index,
      patch: layerPatch(
        textLayers(doc).map((p, i) =>
          i === index ? { ...p, timing: "output", start, end } : p,
        ),
      ),
    };
  }
  return null;
}
