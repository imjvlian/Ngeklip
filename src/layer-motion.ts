import { z } from "zod";
import type { ProjectDocument } from "./clip";
import { audioTracks } from "./audio.ts";
import { visibleBeats } from "./beats.ts";
import { outputDuration } from "./video-layers.ts";

export const edgeNames = {
  fade: "Pudar",
  zoom: "Zoom",
  pop: "Pop",
  rise: "Dari bawah",
  fall: "Dari atas",
  spin: "Putar",
} as const;
export const loopNames = {
  pulse: "Denyut",
  float: "Melayang",
  sway: "Ayun",
  beat: "Ketukan",
} as const;
const settings = {
  duration: z.int().min(100).max(3000),
  intensity: z.number().min(0.1).max(1),
};
const edge = z.object({
  ...settings,
  kind: z.enum(Object.keys(edgeNames) as (keyof typeof edgeNames)[]),
});
export const layerMotionSchema = z
  .object({
    enter: edge.optional(),
    exit: edge.optional(),
    loop: z
      .object({
        ...settings,
        kind: z.enum(Object.keys(loopNames) as (keyof typeof loopNames)[]),
      })
      .optional(),
  })
  .refine((m) => !!(m.enter || m.exit || m.loop));
export type LayerMotion = z.infer<typeof layerMotionSchema>;
export function hasLayerMotion(doc: ProjectDocument) {
  return (
    !!doc.layerMotion ||
    [doc.clips, doc.pip, doc.images, doc.layers].some((list) =>
      list?.some((l) => l.layerMotion),
    )
  );
}
export function layerBeats(doc: ProjectDocument) {
  if (
    ![
      doc,
      ...(doc.clips ?? []),
      ...(doc.pip ?? []),
      ...(doc.images ?? []),
      ...(doc.layers ?? []),
    ].some((l) => l.layerMotion?.loop?.kind === "beat")
  )
    return [];
  return motionBeats(doc);
}
export function motionBeats(doc: ProjectDocument) {
  const total = outputDuration(doc);
  for (const track of audioTracks(doc.audio)) {
    if (track.muted || !track.volume) continue;
    const beats = visibleBeats(track, total);
    if (beats.length) return beats;
  }
  return [];
}

const stillFrame = Object.freeze({ scale: 1, rotation: 0, dy: 0, alpha: 1 });
export function layerFrame(
  m: LayerMotion,
  now: number,
  start: number,
  end: number,
  beats: readonly number[],
) {
  let scale = 1,
    rotation = 0,
    dy = 0,
    alpha = 1;
  const length = Math.max(1, end - start);
  const elapsed = Math.max(0, Math.min(now - start, length));
  const factor = Math.min(
    1,
    length / ((m.enter?.duration ?? 0) + (m.exit?.duration ?? 0) || 1),
  );
  function sample(e: LayerMotion["enter"], distance: number) {
    if (!e || distance >= e.duration * factor) return;
    const p = distance / (e.duration * factor);
    const r = (1 - p) ** 2 * e.intensity;
    if (e.kind === "fade") alpha *= 1 - r;
    if (e.kind === "rise" || e.kind === "fall")
      dy += (e.kind === "rise" ? 1 : -1) * 0.12 * r;
    if (e.kind === "zoom") scale *= 1 - 0.6 * r;
    if (e.kind === "pop") scale *= 1 + (2.8 * p - 0.55) * r;
    if (e.kind === "spin") rotation += 90 * r;
  }
  sample(m.enter, elapsed);
  sample(m.exit, length - elapsed);
  if (m.loop) {
    const { kind, intensity: k, duration } = m.loop;
    const phase = (2 * Math.PI * (elapsed % duration)) / duration;
    if (kind === "pulse") scale *= 1 + 0.09 * k * (1 - Math.cos(phase));
    if (kind === "float") dy += 0.045 * k * Math.sin(phase);
    if (kind === "sway") rotation += 12 * k * Math.sin(phase);
    if (kind === "beat") {
      let lo = 0,
        hi = beats.length;
      while (lo < hi) {
        const mid = (lo + hi) >>> 1;
        if (beats[mid] <= now) lo = mid + 1;
        else hi = mid;
      }
      const hit = beats[lo - 1];
      if (hit >= start && now - hit < duration)
        scale *= 1 + 0.24 * k * (1 - (now - hit) / duration) ** 2;
    }
  }
  if (scale === 1 && rotation === 0 && dy === 0 && alpha === 1)
    return stillFrame;
  return { scale, rotation, dy, alpha };
}
export type LayerFrame = ReturnType<typeof layerFrame>;
