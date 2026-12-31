import { audioTracks, trackLength, withTracks } from "./audio.ts";
import { projectSchema, type ProjectDocument } from "./clip.ts";
import type { Moment } from "./moments";
import { textLayers, layerPatch } from "./presets.ts";
import { speedMap, type Speed } from "./speed.ts";
import { sections, clipDuration } from "./timeline.ts";
import { speechPlan, type Cue } from "./transcript.ts";
import {
  outputDuration,
  poseAt,
  type ExtraClip,
  type Transform,
} from "./video-layers.ts";

export function motion(
  t: Transform | undefined,
  from: number,
  to: number,
  length: number,
): Transform | undefined {
  if (!t || (!t.end && !t.points?.length) || (from === 0 && to === length))
    return t;
  const points: NonNullable<Transform["points"]> = [];
  for (const p of t.points ?? []) {
    const at = Math.round((p.at * length - from * 100) / (to - from));
    if (at > 0 && at < 100 && points.at(-1)?.at !== at)
      points.push({ ...p, at });
  }
  return {
    ...poseAt(t, from, length),
    crop: t.crop,
    frameCrop: t.frameCrop,
    end: poseAt(t, to, length),
    points,
  };
}

// Keep the original sampled playback rates, including partial steps on either edge.
export function trimmedSpeed(
  speed: Speed | undefined,
  length: number,
  start: number,
  end: number,
): Speed | undefined {
  if (typeof speed !== "object" || (start === 0 && end === length))
    return speed;
  const map = speedMap(length, speed);
  const steps: [number, number][] = [[0, map.stepAt(start).rate]];
  for (const step of map.steps)
    if (step.start > start && step.start < end)
      steps.push([step.start - start, step.rate]);
  return steps.length === 1 ? steps[0][1] : { steps };
}

type Piece = ExtraClip & { segments?: ProjectDocument["segments"] };
function sliceVideo(doc: ProjectDocument, start: number, end: number) {
  let offset = 0;
  const pieces: Piece[] = [];
  for (const source of [doc, ...(doc.clips ?? [])]) {
    const length = clipDuration(source);
    const map = speedMap(length, source.speed);
    const from = Math.max(0, start - offset),
      to = Math.min(map.duration, end - offset);
    offset += map.duration;
    if (to <= from) continue;
    const a = map.toSource(from),
      b = Math.max(a + 1, map.toSource(to));
    let cursor = 0;
    const ranges = sections(source).flatMap((part) => {
      const left = Math.max(0, a - cursor),
        right = Math.min(part.end - part.start, b - cursor);
      cursor += part.end - part.start;
      return right > left
        ? [{ start: part.start + left, end: part.start + right }]
        : [];
    });
    const { uri, duration, fit, grade, camera, transition } = source;
    pieces.push({
      uri,
      duration,
      fit,
      grade,
      camera,
      transition,
      layerMotion: source.layerMotion,
      start: ranges[0].start,
      end: ranges[ranges.length - 1].end,
      segments: ranges.length > 1 ? ranges : undefined,
      transform: motion(source.transform, from, to, map.duration),
      speed: trimmedSpeed(source.speed, length, a, b),
    });
  }
  if (!pieces.length) throw new RangeError();
  return pieces;
}
function shift<T extends { start: number; end: number }>(
  rows: T[],
  origin: number,
  length: number,
) {
  return rows.flatMap((row) => {
    const start = Math.max(0, row.start - origin),
      end = Math.min(length, row.end - origin);
    return start < end ? [{ ...row, start, end }] : [];
  });
}
function trimCues(rows: Cue[], origin: number, length: number): Cue[] {
  return rows.flatMap(([a, b, text]) => {
    const start = Math.max(0, a - origin),
      end = Math.min(b - origin, length);
    return start < end ? [[start, end, text] as Cue] : [];
  });
}

export function projectFromMoment(doc: ProjectDocument, item: Moment) {
  const { start, end } = item;
  const source = doc.transcript;
  const plan = speechPlan(doc);
  if (
    !source ||
    source.timeline !== plan.timeline ||
    source.duration !== plan.duration ||
    !source.analysis?.items.some((m) => m.start === start && m.end === end) ||
    start < 0 ||
    end <= start ||
    end > plan.duration
  )
    throw new RangeError("stale");
  const [first, ...clips] = sliceVideo(doc, start, end);
  const keepsPrimary = start < speedMap(clipDuration(doc), doc.speed).duration;
  const next: ProjectDocument = {
    ...doc,
    ...first,
    clips,
    vod: keepsPrimary ? doc.vod : undefined,
    fileName: keepsPrimary ? doc.fileName : undefined,
    transcript: undefined,
    subtitles: undefined,
  };
  const { duration, timeline } = speechPlan(next);
  const length = Math.min(duration, end - start);
  const layers = textLayers(doc).flatMap((layer) => {
    if (layer.timing === "output") return shift([layer], start, length);
    if (
      !keepsPrimary ||
      !sections(next).some((p) => layer.end > p.start && layer.start < p.end)
    )
      return [];
    return [
      {
        ...layer,
        start: Math.max(next.start, layer.start),
        end: Math.min(next.end, layer.end),
      },
    ];
  });
  Object.assign(next, layerPatch(layers));
  next.images = shift(doc.images ?? [], start, length);
  if (doc.effects) next.effects = shift(doc.effects, start, length);
  next.pip = doc.pip?.flatMap((p) => {
    const from = Math.max(0, start - p.offset),
      to = Math.min(p.end - p.start, start + length - p.offset);
    if (to <= from) return [];
    return [
      {
        ...p,
        start: p.start + from,
        end: p.start + to,
        offset: Math.max(0, p.offset - start),
        transform: motion(p.transform, from, to, p.end - p.start)!,
      },
    ];
  });
  if (doc.audio) {
    const tracks = audioTracks(doc.audio).flatMap((t) => {
      const from = Math.max(0, start - t.start),
        to = Math.min(trackLength(t), start + length - t.start);
      if (to <= from) return [];
      return [
        {
          ...t,
          start: Math.max(0, t.start - start),
          inPoint: (t.inPoint ?? 0) + from,
          outPoint: (t.inPoint ?? 0) + to,
          fadeIn: Math.max(0, t.fadeIn - from),
          fadeOut: Math.max(0, t.fadeOut - (trackLength(t) - to)),
        },
      ];
    });
    next.audio = withTracks(
      {
        ...doc.audio,
        source: {
          ...doc.audio.source,
          fadeIn: Math.max(0, doc.audio.source.fadeIn - start),
          fadeOut: Math.max(
            0,
            doc.audio.source.fadeOut - (plan.duration - end),
          ),
        },
      },
      tracks,
    );
  }
  const cues = trimCues(source.cues, start, length);
  next.transcript = {
    ...source,
    cues,
    duration,
    timeline,
    analysis: undefined,
  };
  if (doc.subtitles) {
    if (
      doc.subtitles.timeline !== plan.timeline ||
      doc.subtitles.duration !== plan.duration
    )
      throw new RangeError("subtitles");
    const captions = trimCues(doc.subtitles.cues, start, length);
    if (captions.length)
      next.subtitles = { ...doc.subtitles, cues: captions, duration, timeline };
  }
  return projectSchema.parse(next);
}

// One INSERT keeps a group of clips atomic even if SQLite rejects a row.
export function clipInsert(doc: ProjectDocument, items: Moment[], now: number) {
  if (!items.length || items.length > 10) throw new RangeError();
  const params: (string | number)[] = [];
  for (const [i, item] of items.entries()) {
    const clip = projectFromMoment(doc, item);
    const name =
      item.hook.replace(/[\u0000-\u001f\u007f]+/g, " ").trim() || "Momen";
    params.push(
      "Klip " + (i + 1) + " · " + name,
      JSON.stringify({ ...clip, outputMs: outputDuration(clip) }),
      now,
    );
  }
  return {
    sql:
      "INSERT INTO projects (title,document,updated_at) VALUES " +
      items.map(() => "(?,?,?)").join(","),
    params,
  };
}
