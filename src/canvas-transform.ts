import type { FrameCrop, ProjectDocument } from "./clip";
import {
  centered,
  poseAt,
  clipLength,
  primaryDuration,
  clipOffset,
  pipAt,
  type Pose,
  type Transform,
} from "./video-layers.ts";
import { wrapAngle } from "./caption-transform.ts";

export type Target = {
  group: "primary" | "clips" | "pip" | "images";
  index: number;
};
export type Point = { x: number; y: number };
export const whole: FrameCrop = { left: 0, right: 1, top: 0, bottom: 1 };
const clamp = (v: number, min = 0, max = 1) => Math.max(min, Math.min(max, v));
export function adjustCrop(
  rect: FrameCrop,
  edge: string,
  dx: number,
  dy: number,
) {
  const next = { ...rect };
  if (edge.includes("l"))
    next.left = clamp(rect.left + dx, 0, rect.right - 0.05);
  if (edge.includes("r")) next.right = clamp(rect.right + dx, rect.left + 0.05);
  if (edge.includes("t"))
    next.top = clamp(rect.top + dy, 0, rect.bottom - 0.05);
  if (edge.includes("b"))
    next.bottom = clamp(rect.bottom + dy, rect.top + 0.05);
  return next;
}

function fingers([a, b]: Point[]) {
  return b
    ? {
        x: (a.x + b.x) / 2,
        y: (a.y + b.y) / 2,
        angle: Math.atan2(b.y - a.y, b.x - a.x),
        distance: Math.hypot(b.y - a.y, b.x - a.x),
      }
    : { ...a, angle: 0, distance: 0 };
}

// Apply one transform in canvas pixels, keeping the point under the fingers fixed.
export function gesturePose(
  pose: Pose,
  from: Point[],
  to: Point[],
  width: number,
  height: number,
  image: boolean,
): Pose {
  const a = fingers(from),
    b = fingers(to);
  const pinch = a.distance > 4 && b.distance > 4;
  const scale = clamp(
    pose.scale * (pinch ? b.distance / a.distance : 1),
    image ? 0.05 : 0.1,
    image ? 1 : 4,
  );
  const angle = pinch ? b.angle - a.angle : 0;
  const dx = pose.x * width - a.x,
    dy = pose.y * height - a.y;
  const c = (Math.cos(angle) * scale) / pose.scale,
    s = (Math.sin(angle) * scale) / pose.scale;
  return {
    ...pose,
    x: clamp((b.x + dx * c - dy * s) / width),
    y: clamp((b.y + dx * s + dy * c) / height),
    scale,
    rotation: pinch
      ? wrapAngle(pose.rotation + (angle * 180) / Math.PI)
      : pose.rotation,
  };
}

export function canvasLayer(doc: ProjectDocument, t: Target, time: number) {
  const i = t.index;
  if (t.group === "images") {
    const p = doc.images?.[i];
    if (!p || time < p.start || time >= p.end) return;
    return {
      pose: { x: p.x, y: p.y, scale: p.width, rotation: p.rotation },
      aspect: p.aspect,
      crop: p.frameCrop,
    };
  }
  const item = t.group === "primary" ? doc : doc[t.group]?.[i];
  if (!item) return;
  const transform = item.transform ?? centered;
  const start =
    t.group === "primary"
      ? 0
      : t.group === "clips"
        ? clipOffset(doc, i)
        : doc.pip![i].offset;
  const duration =
    t.group === "primary"
      ? primaryDuration(doc)
      : t.group === "clips"
        ? clipLength(doc.clips![i])
        : item.end - item.start;
  if (
    time < start ||
    time > start + duration ||
    (t.group === "pip" && pipAt(doc.pip![i], time) === null)
  )
    return;
  return {
    pose: poseAt(transform, time - start, duration),
    aspect: 9 / 16,
    crop: transform.frameCrop,
  };
}

type Layer = NonNullable<ReturnType<typeof canvasLayer>>;
export function canvasPatch(
  doc: ProjectDocument,
  t: Target,
  layer: Layer,
  pose: Pose,
  crop: FrameCrop | undefined,
  isolate = false,
): Partial<ProjectDocument> {
  if (t.group === "images")
    return {
      images: doc.images?.map((p, i) =>
        i !== t.index
          ? p
          : {
              ...p,
              x: pose.x,
              y: pose.y,
              width: pose.scale,
              rotation: pose.rotation,
              frameCrop: crop,
            },
      ),
    };
  const original =
    (t.group === "primary" ? doc : doc[t.group]?.[t.index])?.transform ??
    centered;
  const base = layer.pose;
  // Apply the same change across the selected clip, preserving its keyframes.
  const move = <T extends Pose>(p: T): T => ({
    ...p,
    x: clamp(p.x + (pose.x - base.x)),
    y: clamp(p.y + (pose.y - base.y)),
    scale: clamp(p.scale * (pose.scale / base.scale), 0.1, 4),
    rotation: clamp(p.rotation + (pose.rotation - base.rotation), -180, 180),
  });
  const transform: Transform = isolate
    ? { ...pose, crop: original.crop, frameCrop: crop }
    : {
        ...move(original),
        end: original.end && move(original.end),
        points: original.points?.map(move),
        frameCrop: crop,
      };
  if (t.group === "primary") return { transform };
  if (t.group === "clips")
    return {
      clips: doc.clips?.map((p, i) =>
        i === t.index ? { ...p, transform } : p,
      ),
    };
  return {
    pip: doc.pip?.map((p, i) => (i === t.index ? { ...p, transform } : p)),
  };
}
