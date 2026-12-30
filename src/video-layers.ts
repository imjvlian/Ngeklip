import type { ProjectDocument } from "./clip";
import { clipDuration, sections } from "./timeline.ts";

export type Pose = { x: number; y: number; scale: number; rotation: number };
export type Transform = Pose & { crop: number; end?: Pose };
export type Transition = "none" | "fade";
type VideoStyle = { transform?: Transform; transition?: Transition };
export type ExtraClip = VideoStyle & {
  uri: string;
  start: number;
  end: number;
  duration: number;
  fit: "cover" | "contain";
};
export type Pip = {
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
    doc.transform?.end ||
    doc.transition === "fade" ||
    doc.pip?.length ||
    doc.images?.length ||
    doc.audio?.track ||
    doc.audio?.source.fadeIn ||
    doc.audio?.source.fadeOut,
  );
}
export function primaryDuration(doc: Montage) {
  return clipDuration(doc);
}
export function outputDuration(doc: Montage) {
  return (
    primaryDuration(doc) +
    (doc.clips ?? []).reduce((sum, c) => sum + c.end - c.start, 0)
  );
}
export function primaryToOutput(doc: Montage, sourceMs: number) {
  let total = 0;
  for (const part of sections(doc)) {
    total += Math.max(0, Math.min(sourceMs, part.end) - part.start);
    if (sourceMs < part.end) break;
  }
  return total;
}
export function outputToPrimary(doc: Montage, time: number) {
  let remaining = Math.max(0, time);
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
    (doc.clips ?? [])
      .slice(0, index)
      .reduce((sum, c) => sum + c.end - c.start, 0)
  );
}
export function appendedAt(doc: Montage, time: number) {
  let offset = primaryDuration(doc);
  if (time < offset) return;
  for (const [index, clip] of (doc.clips ?? []).entries()) {
    const end = offset + clip.end - clip.start;
    const last = index === (doc.clips?.length ?? 0) - 1;
    if (time < end || (last && time === end)) {
      return {
        index,
        clip,
        offset,
        last,
        sourceMs: Math.min(clip.end - 1, clip.start + time - offset),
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
  const { x, y, rotation, scale, end } = transform;
  if (!end) return { x, y, rotation, scale };
  const t = Math.min(1, Math.max(0, time / Math.max(duration, 1)));
  return {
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
