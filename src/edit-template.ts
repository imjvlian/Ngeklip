import {
  gamingHostTransform,
  gameplayTransform,
  canUseSquad,
  gamingSquad,
  canUseCall,
  speakerCall,
} from "./gaming-squad.ts";
import { z } from "zod";
import {
  projectSchema,
  templateSchema,
  subtitleDefaultsSchema,
  transform,
  type ProjectDocument,
  type TextLayer,
} from "./clip.ts";
import { initialStyle } from "./clip.ts";
import {
  captureTimeline,
  restoreTimeline,
  timelineSchema,
  timelineSlotCount,
  timelineSources,
} from "./template-timeline.ts";
import {
  captureVisual,
  restoreVisual,
  visualSchema,
} from "./template-visual.ts";
import {
  captureAudio,
  restoreAudio,
  templateAudioSchema,
} from "./template-audio.ts";
import { audioTracks, audioSchema, defaults } from "./audio.ts";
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
const projectEditSchema = z
  .strictObject({
    layout: z
      .enum(["gaming-cam", "gaming-squad", "gaming-squad-auto", "speaker-call"])
      .optional(),
    timeline: timelineSchema,
    visual: visualSchema,
    mix: templateAudioSchema.optional(),
    duration: editSchema.shape.duration,
    exampleIndex: editSchema.shape.exampleIndex,
    texts: editSchema.shape.texts,
    effects: effectsSchema,
    subtitles: subtitleDefaultsSchema.optional(),
  })
  .refine(
    (t) =>
      t.duration === t.visual.duration &&
      t.timeline.clips.length === t.visual.clips.length &&
      t.timeline.end === t.visual.video.sourceEnd &&
      t.timeline.clips.every(
        (c, i) =>
          c.slot === t.visual.clips[i]?.sourceSlot &&
          c.end === t.visual.clips[i]?.sourceEnd,
      ) &&
      t.exampleIndex < Math.max(1, t.texts.length) &&
      t.texts.every((l) => l.start < l.end && l.end <= t.duration) &&
      t.effects.every((e) => e.end <= t.duration),
  );
export type ProjectEdit = z.infer<typeof projectEditSchema>;
type Combination = z.infer<typeof editSchema>;
export type EditTemplate = Combination | ProjectEdit;
export const savedTemplateSchema = z.discriminatedUnion("version", [
  templateSchema,
  templateSchema.extend({ version: z.literal(2), edit: editSchema }),
  templateSchema.extend({ version: z.literal(3), edit: projectEditSchema }),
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
): Combination {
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

export function captureProjectEdit(
  doc: ProjectDocument,
  example: CaptionStyle,
  selected?: string,
  includeText = false,
): ProjectEdit {
  const { duration, exampleIndex, texts, effects, subtitles } = captureEdit(
    doc,
    example,
    selected,
    includeText,
  );
  return projectEditSchema.parse({
    duration,
    exampleIndex,
    texts,
    effects,
    subtitles,
    timeline: captureTimeline(doc),
    visual: captureVisual(doc),
    mix: doc.audio && captureAudio(doc.audio),
  });
}

export function projectSlots(edit: ProjectEdit) {
  return {
    videos: timelineSlotCount(edit.timeline),
    pip: edit.visual.pip.filter((p) => p.sourceSlot === undefined).length,
    images: edit.visual.images.length,
    tracks: edit.mix?.tracks.length ?? 0,
  };
}

export function slotSummary(edit: ProjectEdit) {
  const { videos, pip, images, tracks } = projectSlots(edit);
  return [
    videos + " video",
    pip && pip + " PiP terpisah",
    images && images + " gambar",
    tracks && tracks + " audio",
  ]
    .filter(Boolean)
    .join(" · ");
}

type Replacement = { uri: string; duration: number };
export type TemplateMedia = {
  videos: Replacement[];
  pip: Replacement[];
  images: Parameters<typeof restoreVisual>[3];
  tracks: Parameters<typeof restoreAudio>[1];
};

export function mediaFromProject(
  doc: ProjectDocument,
  edit: ProjectEdit,
): TemplateMedia {
  const need = projectSlots(edit);
  const sources = timelineSources(doc);
  const videos = sources.slice(0, need.videos).map((uri) => ({
    uri,
    duration: Math.max(
      ...[doc, ...(doc.clips ?? [])]
        .filter((c) => c.uri === uri)
        .map((c) => c.duration),
    ),
  }));
  const pip = (doc.pip ?? [])
    .filter((p) => !sources.includes(p.uri))
    .slice(0, need.pip)
    .map((p) => ({ uri: p.uri, duration: p.duration ?? p.end }));
  return {
    videos,
    pip,
    images: (doc.images ?? []).slice(0, need.images),
    tracks: audioTracks(doc.audio).slice(0, need.tracks),
  };
}

function gamingFacecam(
  doc: ProjectDocument,
  edit: ProjectEdit,
  area?: import("./clip.ts").FrameCrop,
) {
  const { uri, start, end, duration } = doc;
  // A camera is a time-linked crop of the gameplay. Never substitute the
  // full frame or an existing project's unverified overlay for a missing face.
  const pip = area
    ? [
        {
          uri,
          start,
          end,
          duration,
          offset: 0,
          facecam: area,
          transform: gamingHostTransform(),
        },
      ]
    : [];
  const { layers } = retimeStyles(doc, edit);
  return projectSchema.parse({
    ...doc,
    ...(area ? { fit: "cover", transform: gameplayTransform(false) } : {}),
    pip,
    layers,
    caption: layers[0]?.caption ?? "",
  });
}

export function restoreProjectEdit(
  edit: ProjectEdit,
  media: TemplateMedia,
  detected?: import("./clip.ts").FrameCrop,
): ProjectDocument {
  const need = projectSlots(edit);
  for (const key of ["videos", "pip", "images", "tracks"] as const)
    if (media[key].length !== need[key])
      throw new RangeError("Media yang diperlukan: " + slotSummary(edit));
  if (edit.layout) {
    const video = media.videos[0];
    if (edit.layout === "gaming-cam")
      return gamingFacecam(
        { ...initialStyle, ...video, start: 0, end: video.duration },
        edit,
        detected,
      );
    return (edit.layout === "speaker-call" ? speakerCall : gamingSquad)(
      projectSchema.parse({
        ...initialStyle,
        ...video,
        start: 0,
        end: video.duration,
      }),
      detected,
    );
  }
  const timeline = restoreTimeline(edit.timeline, media.videos);
  const base = projectSchema.parse({
    ...initialStyle,
    version: 1,
    ...timeline,
  });
  const visual = restoreVisual(edit.visual, base, media.pip, media.images);

  const { layers, effects, time } = retimeStyles(visual, edit);
  const mix = edit.mix;
  const audio =
    mix &&
    restoreAudio(
      {
        ...mix,
        tracks: mix.tracks.map((t) => ({ ...t, start: time(t.start) })),
      },
      media.tracks,
    );
  return projectSchema.parse({
    ...visual,
    caption: layers[0]?.caption ?? "",
    layers,
    effects,
    audio,
    subtitleDefaults: edit.subtitles,
  });
}

function retimeStyles(doc: ProjectDocument, edit: EditTemplate) {
  const duration = outputDuration(doc);
  const time = (ms: number) => Math.round((ms / edit.duration) * duration);
  const old = "timeline" in edit ? [] : textLayers(doc);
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
  return { layers, effects, time };
}

export function applyEdit(
  doc: ProjectDocument,
  edit: EditTemplate,
  detected?: import("./clip.ts").FrameCrop,
): ProjectDocument {
  if ("timeline" in edit && edit.layout) {
    if (edit.layout === "gaming-cam") {
      if (!canUseCall(doc))
        throw new RangeError("Gunakan satu rekaman gameplay.");
      return gamingFacecam(doc, edit, detected);
    }
    if (edit.layout === "speaker-call") {
      if (!canUseCall(doc))
        throw new RangeError("Gunakan satu rekaman panggilan.");
      return speakerCall(doc, detected);
    }
    if (!canUseSquad(doc))
      throw new RangeError(
        "Gaming Squad memerlukan satu klip dengan kecepatan normal dan ruang untuk dua kamera.",
      );
    return gamingSquad(doc, detected);
  }
  if ("timeline" in edit)
    return restoreProjectEdit(edit, mediaFromProject(doc, edit));
  const { layers, effects } = retimeStyles(doc, edit);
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
