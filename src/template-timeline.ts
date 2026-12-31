import { z } from "zod";
import { projectSchema, type ProjectDocument } from "./clip.ts";
import { joinSchema } from "./joins.ts";
import { clipDuration } from "./timeline.ts";

const trim = {
  start: projectSchema.shape.start,
  end: projectSchema.shape.end,
};
const entry = joinSchema.strict().optional();
const sourceFields = {
  ...trim,
  duration: projectSchema.shape.duration,
  fit: projectSchema.shape.fit,
  speed: projectSchema.shape.speed,
  transition: projectSchema.shape.transition,
};
const validRange = (part: { start: number; end: number; duration: number }) =>
  part.start < part.end && part.end <= part.duration;

// A slot identifies a replacement video, not a cut. Repeated cuts and
// duplicates can therefore share one replacement without retaining its URI.
export const timelineSchema = z
  .strictObject({
    ...sourceFields,
    slot: z.literal(0),
    lastUsedEnd: z.array(z.int().positive()).min(1).max(13),
    segments: z
      .array(z.strictObject({ ...trim, entry }))
      .min(1)
      .max(64)
      .optional(),
    clips: z
      .array(
        z
          .strictObject({
            ...sourceFields,
            slot: z.int().min(0).max(12),
            entry,
          })
          .refine(validRange),
      )
      .max(12),
  })
  .refine(validRange)
  .refine(
    (main) =>
      main.segments?.every(
        (segment, i, all) =>
          segment.start >= (i ? all[i - 1].end : main.start) &&
          segment.start < segment.end &&
          segment.end <= main.end,
      ) ?? true,
  )
  .refine(({ clips, end, lastUsedEnd }) => {
    let next = 1;
    for (const { slot, end: clipEnd } of clips) {
      if (slot > next || clipEnd > lastUsedEnd[slot]) return false;
      if (slot === next) next++;
    }
    return next === lastUsedEnd.length && end <= lastUsedEnd[0];
  });

export type TemplateTimeline = z.infer<typeof timelineSchema>;
type Video = { uri: string; duration: number };

export function timelineSources(doc: ProjectDocument) {
  return [...new Set([doc.uri, ...(doc.clips ?? []).map((c) => c.uri)])];
}

export function timelineSlotCount(timeline: TemplateTimeline) {
  return timeline.lastUsedEnd.length;
}

export function captureTimeline(doc: ProjectDocument): TemplateTimeline {
  const sources = timelineSources(doc);
  const parts = [doc, ...(doc.clips ?? []), ...(doc.pip ?? [])];
  function capture({
    start,
    end,
    duration,
    fit,
    speed,
    transition,
  }: Pick<ProjectDocument, keyof typeof sourceFields>) {
    return { start, end, duration, fit, speed, transition };
  }
  return timelineSchema.parse({
    ...capture(doc),
    slot: 0,
    lastUsedEnd: sources.map((uri) =>
      Math.max(...parts.filter((p) => p.uri === uri).map((p) => p.end)),
    ),
    segments: doc.segments?.map(({ start, end, entry }) => ({
      start,
      end,
      entry,
    })),
    clips: (doc.clips ?? []).map((clip) => ({
      ...capture(clip),
      slot: sources.indexOf(clip.uri),
      entry: clip.entry,
    })),
  });
}

export function timelineScale(
  timeline: Pick<TemplateTimeline, "lastUsedEnd">,
  slot: number,
  replacementDuration: number,
) {
  const last = timeline.lastUsedEnd[slot];
  if (
    !(last > 0) ||
    !Number.isSafeInteger(replacementDuration) ||
    replacementDuration <= 0
  )
    throw new RangeError("Durasi video pengganti tidak valid.");
  return Math.min(1, replacementDuration / last);
}

// Sampled speed anchors are measured on the concatenated source clock,
// excluding gaps. Adjacent anchors may round to the same millisecond.
function retimeSpeed(
  speed: ProjectDocument["speed"],
  from: number,
  to: number,
) {
  if (
    from === to ||
    !speed ||
    typeof speed === "number" ||
    Array.isArray(speed)
  )
    return speed;
  const steps = new Map<number, number>();
  for (const [start, rate] of speed.steps) {
    if (start >= from) break;
    steps.set(Math.min(to - 1, Math.round((start / from) * to)), rate);
  }
  return { steps: [...steps] };
}

export function restoreTimeline(
  input: TemplateTimeline,
  videos: readonly Video[],
) {
  const timeline = timelineSchema.parse(input);
  function restore(part: TemplateTimeline | TemplateTimeline["clips"][number]) {
    const video = videos[part.slot];
    if (!video || !projectSchema.shape.uri.safeParse(video.uri).success)
      throw new RangeError("Pilih video untuk setiap slot template.");
    const scale = timelineScale(timeline, part.slot, video.duration);
    const end = Math.min(
      video.duration,
      Math.max(1, Math.round(part.end * scale)),
    );
    const start = Math.min(end - 1, Math.round(part.start * scale));
    return {
      uri: video.uri,
      duration: video.duration,
      start,
      end,
      fit: part.fit,
      transition: part.transition,
    };
  }
  const main = restore(timeline);
  const scale = timelineScale(timeline, 0, main.duration);
  if ((timeline.segments?.length ?? 1) > main.end - main.start)
    throw new RangeError(
      "Video pengganti terlalu singkat untuk semua potongan.",
    );
  let cursor = main.start;
  const segments = timeline.segments?.map((segment, i, all) => {
    // Leave at least one millisecond for every remaining cut.
    const latest = main.end - (all.length - i - 1);
    const start = Math.min(
      latest - 1,
      Math.max(cursor, Math.round(segment.start * scale)),
    );
    const end = Math.min(
      latest,
      Math.max(start + 1, Math.round(segment.end * scale)),
    );
    cursor = end;
    return { start, end, entry: segment.entry };
  });
  const clips = timeline.clips.map((clip) => {
    const part = restore(clip);
    return {
      ...part,
      entry: clip.entry,
      speed: retimeSpeed(
        clip.speed,
        clip.end - clip.start,
        part.end - part.start,
      ),
    };
  });
  return {
    ...main,
    segments,
    speed: retimeSpeed(
      timeline.speed,
      clipDuration(timeline),
      clipDuration({ ...main, segments }),
    ),
    clips,
  };
}
