import type { ProjectDocument, TextLayer } from "./clip";
import { audioTracks, withTracks, trackLength } from "./audio.ts";
import { sections } from "./timeline.ts";
import { currentSubtitles } from "./subtitles.ts";
import { effectNames, validStack } from "./effects.ts";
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
  | "primary"
  | "clips"
  | "pip"
  | "images"
  | "effects"
  | "text"
  | "source"
  | "music"
  | "subtitles";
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
  // Pack disjoint effects together without changing the render order or selection.
  const lanes: Block[][] = [];
  const effects = doc.effects?.map(({ kind, start, end }, index): Block => ({
    group: "effects",
    label: "FX · " + effectNames[kind],
    start,
    end: Math.min(end, total),
    index,
  }));
  for (const block of effects?.sort((a, b) => a.start - b.start) ?? []) {
    if (block.start >= block.end) continue;
    const lane = lanes.find((row) => row.at(-1)!.end <= block.start);
    if (lane) lane.push(block);
    else lanes.push([block]);
  }
  rows.push(...lanes);
  doc.pip?.forEach((p, index) =>
    rows.push([
      {
        group: "pip",
        index,
        label: p.discord
          ? "Discord"
          : p.facecam
            ? "Facecam"
            : "PiP " + (index + 1),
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
  const captions = currentSubtitles(doc);
  if (captions?.cues.length) {
    rows.splice(
      1,
      0,
      captions.cues.map(([start, end, text], index): Block => ({
        group: "subtitles",
        index,
        start,
        end,
        label: text || "Subtitle " + (index + 1),
      })),
    );
  }
  return rows;
}

export function retimeEffect(
  doc: ProjectDocument,
  index: number,
  start: number,
  end: number,
) {
  const effects = doc.effects?.slice();
  if (
    !effects?.[index] ||
    !Number.isSafeInteger(start) ||
    !Number.isSafeInteger(end) ||
    start < 0 ||
    end > outputDuration(doc)
  )
    return null;
  effects[index] = { ...effects[index], start, end };
  return validStack(effects) ? { effects } : null;
}

export function shiftBlock(
  doc: ProjectDocument,
  b: Block,
  delta: number,
): { patch: Partial<ProjectDocument>; time: number; index: number } | null {
  const { group, index } = b;
  const duration = b.end - b.start;
  const limit = outputDuration(doc);
  if (group === "subtitles") {
    const track = currentSubtitles(doc);
    const cue = track?.cues[index];
    if (!track || !cue) return null;
    const lower = track.cues[index - 1]?.[1] ?? 0;
    const upper = (track.cues[index + 1]?.[0] ?? limit) - duration;
    const time = Math.max(lower, Math.min(upper, Math.round(b.start + delta)));
    if (time === b.start) return null;
    const cues = track.cues.slice();
    cues[index] = [time, time + duration, cue[2]];
    return { time, index, patch: { subtitles: { ...track, cues } } };
  }
  const time = Math.max(
    0,
    Math.min(
      limit -
        (group === "text" || group === "images" || group === "effects"
          ? duration
          : 1),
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
  if (group === "effects") {
    const patch = retimeEffect(doc, index, time, time + duration);
    return patch ? { patch, time, index } : null;
  }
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
