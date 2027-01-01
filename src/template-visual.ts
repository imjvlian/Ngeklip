import { z } from "zod";
import { projectSchema, type ProjectDocument, type Picture } from "./clip.ts";
import { outputDuration } from "./video-layers.ts";
import { timelineScale, timelineSources } from "./template-timeline.ts";
import type { Camera } from "./camera";

// Reuse the project's validators, but allow only visual fields in a template.
const primary = projectSchema.shape;
const overlay = primary.pip.unwrap().element.shape;
const picture = primary.images.unwrap().element.shape;
const slot = z.int().min(0).max(12);
const video = z.strictObject({
  sourceSlot: slot,
  sourceEnd: primary.end,
  transform: primary.transform,
  grade: primary.grade,
  camera: primary.camera,
  layerMotion: primary.layerMotion,
});
const pip = z
  .strictObject({
    sourceSlot: slot.optional(),
    start: overlay.start,
    end: overlay.end,
    offset: overlay.offset,
    transform: overlay.transform,
    grade: overlay.grade,
    layerMotion: overlay.layerMotion,
    facecam: overlay.facecam,
    discord: overlay.discord,
    mask: overlay.mask,
    maskSize: overlay.maskSize,
    blend: overlay.blend,
    cutout: overlay.cutout,
  })
  .refine((p) => p.end > p.start);
const image = z
  .strictObject({
    start: picture.start,
    end: picture.end,
    x: picture.x,
    y: picture.y,
    width: picture.width,
    rotation: picture.rotation,
    frameCrop: picture.frameCrop,
    sprite: picture.sprite,
    aspect: picture.aspect,
    layerMotion: picture.layerMotion,
  })
  .refine((p) => p.end > p.start);

export const visualSchema = z
  .strictObject({
    duration: z.int().positive(),
    video,
    clips: z.array(video).max(12),
    pip: z.array(pip).max(2),
    images: z.array(image).max(6),
  })
  .refine((v) => {
    const slots = new Set([v.video, ...v.clips].map((c) => c.sourceSlot));
    return (
      v.video.sourceSlot === 0 &&
      v.pip.every((p) => p.sourceSlot === undefined || slots.has(p.sourceSlot))
    );
  });
export type TemplateVisual = z.infer<typeof visualSchema>;

export function captureVisual(doc: ProjectDocument): TemplateVisual {
  const sources = timelineSources(doc);
  function capture({
    uri,
    end,
    transform,
    grade,
    camera,
    layerMotion,
  }: Pick<
    ProjectDocument,
    "uri" | "end" | "transform" | "grade" | "camera" | "layerMotion"
  >) {
    return {
      sourceSlot: sources.indexOf(uri),
      sourceEnd: end,
      transform,
      grade,
      camera,
      layerMotion,
    };
  }
  return visualSchema.parse({
    duration: outputDuration(doc),
    video: capture(doc),
    clips: doc.clips?.map(capture) ?? [],
    pip:
      doc.pip?.map(
        ({
          uri,
          start,
          end,
          offset,
          transform,
          grade,
          layerMotion,
          facecam,
          discord,
          mask,
          maskSize,
          blend,
          cutout,
        }) => {
          const sourceSlot = sources.indexOf(uri);
          return {
            sourceSlot: sourceSlot < 0 ? undefined : sourceSlot,
            start,
            end,
            offset,
            transform,
            grade,
            layerMotion,
            facecam,
            ...(discord ? { discord } : {}),
            mask,
            maskSize,
            blend,
            cutout,
          };
        },
      ) ?? [],
    images:
      doc.images?.map(
        ({
          start,
          end,
          x,
          y,
          width,
          rotation,
          frameCrop,
          sprite,
          aspect,
          layerMotion,
        }) => ({
          start,
          end,
          x,
          y,
          width,
          rotation,
          frameCrop,
          sprite,
          aspect,
          layerMotion,
        }),
      ) ?? [],
  });
}

// Camera points use the source clock, unlike layer offsets on the output clock.
// Compression can round several samples to a single frame.
function retimeCamera(
  camera: Camera | undefined,
  scale: number,
): Camera | undefined {
  if (!camera || scale === 1) return camera;
  const start = Math.round(camera.start * scale);
  const end = Math.round(camera.end * scale);
  if (end - start < 2) return;
  const points: Camera["points"] = [];
  for (const [time, x, y] of camera.points) {
    const ms = Math.min(end - 1, Math.round(time * scale));
    if (points.at(-1)?.[0] === ms) points.pop();
    points.push([ms, x, y]);
  }
  if (points.length === 1) {
    const [, x, y] = points[0];
    if (points[0][0] === start) points.push([end - 1, x, y]);
    else points.unshift([start, x, y]);
  }
  return {
    ...camera,
    start,
    end,
    points,
    lost: Math.min(points.length, camera.lost),
  };
}

type VideoInput = Pick<ProjectDocument, "uri" | "duration">;
type PictureInput = Pick<Picture, "uri" | "aspect" | "sprite">;
export function restoreVisual(
  visual: TemplateVisual,
  doc: ProjectDocument,
  pipInputs: readonly VideoInput[],
  images: readonly PictureInput[],
): ProjectDocument {
  const v = visualSchema.parse(visual);
  const duration = outputDuration(doc);
  const time = (ms: number) => Math.round((ms / v.duration) * duration);
  const sources = [doc, ...(doc.clips ?? [])];
  const styles = [v.video, ...v.clips];
  const required = v.pip.filter((p) => p.sourceSlot === undefined).length;
  if (
    sources.length !== styles.length ||
    images.length !== v.images.length ||
    (pipInputs.length !== required && pipInputs.length !== v.pip.length)
  )
    throw new Error("Jumlah media tidak sesuai dengan slot template.");
  const lastUsedEnd: number[] = [];
  for (const { sourceSlot, sourceEnd } of styles)
    lastUsedEnd[sourceSlot] = Math.max(lastUsedEnd[sourceSlot] ?? 0, sourceEnd);
  for (const { sourceSlot, end } of v.pip) {
    if (sourceSlot !== undefined)
      lastUsedEnd[sourceSlot] = Math.max(lastUsedEnd[sourceSlot], end);
  }
  const scale = (slot: number, media: VideoInput) =>
    timelineScale({ lastUsedEnd }, slot, media.duration);
  function attributes(
    { sourceSlot, transform, grade, layerMotion, camera }: typeof v.video,
    media: VideoInput,
  ) {
    return {
      transform,
      grade,
      layerMotion,
      camera: retimeCamera(camera, scale(sourceSlot, media)),
    };
  }
  let nextInput = 0;
  return projectSchema.parse({
    ...doc,
    ...attributes(v.video, doc),
    clips: doc.clips?.map((clip, i) => ({
      ...clip,
      ...attributes(v.clips[i], clip),
    })),
    pip: v.pip.map(({ sourceSlot, start, end, offset, ...style }, i) => {
      const media =
        sourceSlot === undefined
          ? pipInputs[pipInputs.length === required ? nextInput++ : i]
          : sources[styles.findIndex((c) => c.sourceSlot === sourceSlot)];
      const ratio =
        sourceSlot === undefined
          ? Math.min(1, media.duration / end)
          : scale(sourceSlot, media);
      const from = Math.min(media.duration - 1, Math.round(start * ratio));
      return {
        ...style,
        uri: media.uri,
        duration: media.duration,
        offset: Math.min(duration - 1, time(offset)),
        start: from,
        end: Math.max(
          from + 1,
          Math.min(media.duration, Math.round(end * ratio)),
        ),
      };
    }),
    images: v.images.map(({ start, end, ...style }, i) => {
      const from = Math.min(duration - 1, time(start));
      // Atlas geometry must come from the replacement to avoid rendering a
      // still image as a sprite sheet or using the wrong frame dimensions.
      const { uri, aspect, sprite } = images[i];
      return {
        ...style,
        uri,
        aspect,
        sprite,
        start: from,
        end: Math.max(from + 1, Math.min(duration, time(end))),
      };
    }),
  });
}
