import { z } from "zod";

const unit = z.number().min(0).max(1);
const point = z.tuple([
  z.int().nonnegative(),
  z.number().min(-1).max(1),
  z.number().min(-1).max(1),
]);
export const cameraSchema = z
  .object({
    mode: z.enum(["track", "steady", "speaker"]),
    speakerZoom: z.number().min(1).max(6).optional(),
    fit: z.enum(["cover", "contain"]),
    x: unit,
    y: unit,
    strength: unit,
    start: z.int().nonnegative(),
    end: z.int().positive(),
    lost: z.int().nonnegative(),
    points: z.array(point).min(2).max(1000),
  })
  .refine(
    (c) =>
      c.end > c.start &&
      c.end - c.start <= (c.mode === "speaker" ? 120000 : 30000) &&
      (c.mode !== "speaker" || c.speakerZoom !== undefined) &&
      c.lost <= c.points.length &&
      c.points.every(
        ([ms], i) =>
          ms >= c.start && ms < c.end && (!i || ms > c.points[i - 1][0]),
      ),
  );
export type Camera = z.infer<typeof cameraSchema>;
type Source = {
  fit: string;
  start: number;
  end: number;
  segments?: { start: number; end: number }[];
  camera?: Camera;
};

export function sourceRange(clip: Source) {
  return {
    start: clip.segments?.[0]?.start ?? clip.start,
    end: clip.segments?.at(-1)?.end ?? clip.end,
  };
}

// A narrower edit can reuse source timestamps. Extending past the analysis or
// changing the framing requires a fresh pass.
export function activeCamera(clip: Source) {
  const c = clip.camera;
  if (!c || c.fit !== clip.fit || !c.strength) return;
  const { start, end } = sourceRange(clip);
  if (start >= c.start && end <= c.end) return c;
}

export function cameraPlan(c?: Camera) {
  if (!c) return;
  if (c.mode === "speaker") {
    const zoom = c.speakerZoom!;
    const edge = (1 - 1 / zoom) / 2;
    const move = (n: number) => Math.max(-edge, Math.min(edge, n * c.strength));
    return {
      speaker: true,
      zoom,
      points: c.points.map(([ms, x, y]) => [ms, move(x), move(y)] as const),
    };
  }
  // Cap the crop at 1.6x for tracking so large excursions pan to the safe edge.
  const limit = c.mode === "track" ? 0.1875 : 0.08;
  let peak = 0;
  const points = c.points.map(([ms, dx, dy]) => {
    const x = Math.min(limit, Math.max(-limit, dx * c.strength));
    const y = Math.min(limit, Math.max(-limit, dy * c.strength));
    peak = Math.max(peak, Math.abs(x), Math.abs(y));
    return [ms, x, y] as const;
  });
  return { points, zoom: 1 / (1 - 2 * peak) };
}
export function cameraAt(plan: ReturnType<typeof cameraPlan>, ms: number) {
  if (!plan) return { x: 0, y: 0, zoom: 1 };
  const { points, zoom } = plan;
  let lo = 0,
    hi = points.length - 1;
  while (lo + 1 < hi) {
    const mid = (lo + hi) >> 1;
    if (points[mid][0] <= ms) lo = mid;
    else hi = mid;
  }
  const a = points[lo],
    b = points[hi];
  const f = Math.max(0, Math.min(1, (ms - a[0]) / (b[0] - a[0])));
  return {
    x: (a[1] + (b[1] - a[1]) * f) * zoom,
    y: (a[2] + (b[2] - a[2]) * f) * zoom,
    zoom,
  };
}
