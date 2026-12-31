import { z } from "zod";
import {
  projectSchema,
  templateSchema,
  subtitleDefaultsSchema,
  transform,
  type ProjectDocument,
  type TextLayer,
} from "./clip.ts";
import { audioSchema, defaults } from "./audio.ts";
import { gradeSchema } from "./color-grade.ts";
import { effectsSchema } from "./effects.ts";
import { layerMotionSchema } from "./layer-motion.ts";
import { joinSchema, junctions } from "./joins.ts";
import { captionOnly, textLayers, type CaptionStyle } from "./presets.ts";
import { outputDuration } from "./video-layers.ts";
import { captionRange } from "./tracks.ts";

// A template can only refer to slots. No media identifiers, analysis, captions
// from speech recognition, account settings or project references are stored.
const visual = z.strictObject({
  transform: transform.optional(),
  grade: gradeSchema.optional(),
  layerMotion: layerMotionSchema.optional(),
});
const span = { start: z.int().nonnegative(), end: z.int().positive() };
const unit = z.number().min(0).max(1);
const picture = z.strictObject({
  x: unit,
  y: unit,
  width: unit.min(0.05),
  rotation: z.number().min(-180).max(180),
  frameCrop: transform.shape.frameCrop,
  layerMotion: layerMotionSchema.optional(),
});
export const editSchema = z
  .strictObject({
    duration: z.int().positive(),
    exampleIndex: z.int().min(0).max(31),
    video: visual,
    clips: z.array(visual).max(12),
    pip: z.array(visual).max(2),
    images: z.array(picture).max(6),
    joins: z.array(joinSchema.nullable()).max(75),
    effects: effectsSchema,
    sound: audioSchema.shape.source.shape.sound,
    subtitles: subtitleDefaultsSchema.optional(),
    texts: z
      .array(
        z.strictObject({
          ...span,
          style: templateSchema.shape.style,
          layerMotion: layerMotionSchema.optional(),
        }),
      )
      .max(32),
  })
  .refine(
    (t) =>
      t.texts.every((l) => l.start < l.end && l.end <= t.duration) &&
      t.effects.every((e) => e.end <= t.duration),
  );
export type EditTemplate = z.infer<typeof editSchema>;
export const savedTemplateSchema = z.discriminatedUnion("version", [
  templateSchema,
  templateSchema.extend({ version: z.literal(2), edit: editSchema }),
]);

function attributes(p: z.infer<typeof visual>) {
  const { transform, grade, layerMotion } = p;
  return {
    ...(transform && { transform }),
    ...(grade && { grade }),
    ...(layerMotion && { layerMotion }),
  };
}
export function captureEdit(
  doc: ProjectDocument,
  example: CaptionStyle,
  selected?: string,
  includeText = false,
): EditTemplate {
  const duration = outputDuration(doc);
  const text = textLayers(doc);
  const selectedIndex = Math.max(
    0,
    text.findIndex((l) => l.id === selected),
  );
  let exampleIndex = 0;
  let count = 0;
  const texts = text.flatMap((l, i) => {
    const { start, end } = captionRange(doc, l);
    if (start >= duration || end <= start || !l.caption.trim()) return [];
    if (i === selectedIndex) exampleIndex = count;
    count++;
    const style =
      i === selectedIndex
        ? captionOnly(example)
        : {
            ...captionOnly(l),
            caption: includeText ? l.caption : "Teks " + (i + 1),
          };
    return [
      {
        start,
        end: Math.min(duration, end),
        style,
        layerMotion: l.layerMotion,
      },
    ];
  });
  const sub = doc.subtitles ?? doc.subtitleDefaults;
  return editSchema.parse({
    duration,
    exampleIndex,
    video: attributes(doc),
    clips: doc.clips?.map(attributes) ?? [],
    pip: doc.pip?.map(attributes) ?? [],
    images:
      doc.images?.map(({ x, y, width, rotation, frameCrop, layerMotion }) => ({
        x,
        y,
        width,
        rotation,
        frameCrop,
        layerMotion,
      })) ?? [],
    joins: junctions(doc).map((j) => j.entry ?? null),
    effects: (doc.effects ?? [])
      .filter((e) => e.start < duration)
      .map((e) => ({ ...e, end: Math.min(e.end, duration) })),
    sound: doc.audio?.source.sound,
    subtitles: sub && { style: sub.style, animation: sub.animation },
    texts,
  });
}

export function applyEdit(
  doc: ProjectDocument,
  edit: EditTemplate,
): ProjectDocument {
  const duration = outputDuration(doc);
  const time = (ms: number) => Math.round((ms / edit.duration) * duration);
  const old = textLayers(doc);
  const used = new Set(old.map((t) => t.id));
  const layers: TextLayer[] = edit.texts.map(
    ({ style, start, end, layerMotion }, i) => {
      const prior = old[i];
      let id = "template-" + i;
      while (used.has(id)) id += "-";
      used.add(id);
      const from = Math.min(duration - 1, time(start));
      return {
        ...style,
        caption: prior?.caption.trim() ? prior.caption : style.caption,
        id: prior?.id ?? id,
        layerMotion,
        timing: "output",
        start: from,
        end: Math.max(from + 1, time(end)),
      };
    },
  );
  layers.push(...old.slice(layers.length));
  const effects = edit.effects
    .map((e) => ({ ...e, start: time(e.start), end: time(e.end) }))
    .filter((e) => e.start < e.end);
  const segmentCount = doc.segments?.length ?? 1;
  const entry = (i: number) => (edit.joins[i] ? { entry: edit.joins[i] } : {});
  const next: ProjectDocument = {
    ...doc,
    ...attributes(edit.video),
    ...(edit.texts.length ? { layers, caption: layers[0].caption } : {}),
    ...(edit.effects.length ? { effects } : {}),
    ...(edit.sound
      ? {
          audio: {
            ...doc.audio,
            source: { ...(doc.audio?.source ?? defaults), sound: edit.sound },
          },
        }
      : {}),
    ...(edit.subtitles
      ? {
          subtitleDefaults: edit.subtitles,
          subtitles: doc.subtitles && {
            ...doc.subtitles,
            style: edit.subtitles.style,
            animation: edit.subtitles.animation,
          },
        }
      : {}),
    segments: doc.segments?.map((s, i) => ({ ...s, ...entry(i - 1) })),
    clips: doc.clips?.map((c, i) => ({
      ...c,
      ...edit.clips[i],
      ...entry(i + segmentCount - 1),
    })),
    pip: doc.pip?.map((p, i) => ({ ...p, ...edit.pip[i] })),
    images: doc.images?.map((p, i) => ({ ...p, ...edit.images[i] })),
  };
  return projectSchema.parse(next);
}
