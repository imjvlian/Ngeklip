import { activeCamera, type Camera } from "./camera.ts";
import type { PipStyle } from "./pip-style";
import type { Grade } from "./color-grade";
import { speedMap, type Speed } from "./speed.ts";
import type { ProjectDocument, FrameCrop } from "./clip";
import { clipDuration, sections } from "./timeline.ts";

export type Pose = {
  opacity?: number;
  x: number;
  y: number;
  scale: number;
  rotation: number;
};
export type Transform = Pose & {
  frameCrop?: FrameCrop;
  crop: number;
  end?: Pose;
  points?: (Pose & { at: number })[];
};
export type Transition = "none" | "fade";
type VideoStyle = {
  layerMotion?: import("./layer-motion").LayerMotion;
  camera?: Camera;
  grade?: Grade;
  speed?: Speed;
  transform?: Transform;
  transition?: Transition;
};
export type ExtraClip = VideoStyle & {
  entry?: import("./joins").Join;
  uri: string;
  start: number;
  end: number;
  duration: number;
  fit: "cover" | "contain";
};
export type Pip = PipStyle & {
  facecam?: FrameCrop;
  discord?: true;
  layerMotion?: import("./layer-motion").LayerMotion;
  grade?: Grade;
  uri: string;
  start: number;
  end: number;
  offset: number;
  transform: Transform;
};
export type Montage = ProjectDocument &
  VideoStyle & { clips?: ExtraClip[]; pip?: Pip[] };
export const centered: Transform = {
  x: 0.5,
  y: 0.5,
  rotation: 0,
  scale: 1,
  crop: 0,
};
export const inset: Transform = { ...centered, x: 0.74, y: 0.25, scale: 0.38 };

// Text has its own clock. A static primary video can play entirely on the native surface.
export function needsPreviewClock(doc: ProjectDocument) {
  return Boolean(
    activeCamera(doc) ||
    doc.layerMotion ||
    doc.effects?.some((e) => e.intensity > 0) ||
    doc.transform?.end ||
    doc.transform?.points?.length ||
    doc.transition === "fade" ||
    doc.segments?.some((s) => s.entry) ||
    doc.clips?.[0]?.entry ||
    doc.pip?.length ||
    doc.images?.length ||
    doc.audio?.track ||
    doc.audio?.tracks?.length ||
    doc.audio?.source.sound ||
    doc.audio?.source.fadeIn ||
    doc.audio?.source.fadeOut,
  );
}
// Edits replace speed curves. Keep compiled steps private and release them with the clip.
const maps = new WeakMap<
  VideoStyle,
  { length: number; speed?: Speed; map: ReturnType<typeof speedMap> }
>();
function playbackMap(clip: VideoStyle, length: number) {
  const cached = maps.get(clip);
  if (cached && cached.length === length && cached.speed === clip.speed)
    return cached.map;
  const map = speedMap(length, clip.speed);
  maps.set(clip, { length, speed: clip.speed, map });
  return map;
}
export function primaryDuration(doc: Montage) {
  return playbackMap(doc, clipDuration(doc)).duration;
}
export function clipLength(c: ExtraClip) {
  return playbackMap(c, c.end - c.start).duration;
}
export function outputDuration(doc: Montage) {
  if (!doc.clips?.length) return primaryDuration(doc);
  return (
    primaryDuration(doc) + doc.clips.reduce((sum, c) => sum + clipLength(c), 0)
  );
}
export function primaryElapsed(doc: Montage, sourceMs: number) {
  if (!doc.segments?.length)
    return Math.max(0, Math.min(sourceMs, doc.end) - doc.start);
  let total = 0;
  for (const part of sections(doc)) {
    total += Math.max(0, Math.min(sourceMs, part.end) - part.start);
    if (sourceMs < part.end) break;
  }
  return total;
}
export function primaryToOutput(doc: Montage, sourceMs: number) {
  return playbackMap(doc, clipDuration(doc)).toOutput(
    primaryElapsed(doc, sourceMs),
  );
}
export function outputToPrimary(doc: Montage, time: number) {
  let remaining = playbackMap(doc, clipDuration(doc)).toSource(time);
  if (!doc.segments?.length) return doc.start + remaining;
  const parts = sections(doc);
  for (const part of parts) {
    if (remaining < part.end - part.start) return part.start + remaining;
    remaining -= part.end - part.start;
  }
  return parts[parts.length - 1].end;
}
export function clipOffset(doc: Montage, index: number) {
  return (
    primaryDuration(doc) +
    (doc.clips ?? []).slice(0, index).reduce((sum, c) => sum + clipLength(c), 0)
  );
}
export function appendedAt(doc: Montage, time: number) {
  let offset = primaryDuration(doc);
  if (time < offset) return;
  for (const [index, clip] of (doc.clips ?? []).entries()) {
    const map = playbackMap(clip, clip.end - clip.start);
    const end = offset + map.duration;
    const last = index === (doc.clips?.length ?? 0) - 1;
    if (time < end || (last && time === end)) {
      return {
        index,
        clip,
        offset,
        last,
        sourceMs: Math.min(
          clip.end - 1,
          clip.start + map.toSource(time - offset),
        ),
      };
    }
    offset = end;
  }
}
export function pipAt(pip: Pip, time: number) {
  const source = pip.start + time - pip.offset;
  return source >= pip.start && source < pip.end ? source : null;
}
export function poseAt(
  transform: Transform,
  time: number,
  duration: number,
): Pose {
  const percent = Math.max(
    0,
    Math.min(100, (time / Math.max(1, duration)) * 100),
  );
  let from: Pose = transform,
    start = 0,
    stop = 100,
    end = transform.end;
  for (const point of transform.points ?? []) {
    if (percent < point.at) {
      end = point;
      stop = point.at;
      break;
    }
    from = point;
    start = point.at;
  }
  const { x, y, rotation, scale, opacity } = from;
  end ??= from;
  const t = (percent - start) / (stop - start);
  return {
    ...(opacity !== undefined || end.opacity !== undefined
      ? { opacity: (opacity ?? 1) + ((end.opacity ?? 1) - (opacity ?? 1)) * t }
      : {}),
    x: x + (end.x - x) * t,
    y: y + (end.y - y) * t,
    rotation: rotation + (end.rotation - rotation) * t,
    scale: scale + (end.scale - scale) * t,
  };
}
export function fadeOpacity(time: number, duration: number) {
  if (duration <= 0) return 1;
  return Math.max(
    0,
    Math.min(1, Math.min(time, duration - time) / Math.min(300, duration / 2)),
  );
}
export function moveItem<T>(items: T[], from: number, to: number) {
  if (
    from < 0 ||
    to < 0 ||
    from >= items.length ||
    to >= items.length ||
    from === to
  )
    return items;
  const next = items.slice();
  next.splice(to, 0, ...next.splice(from, 1));
  return next;
}
