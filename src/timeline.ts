export type TrimRange = { start: number; end: number; duration: number };
export type DragTarget = "start" | "end" | "playhead";

export function sampleTimes(duration: number) {
  const count = Math.min(8, Math.max(1, Math.ceil(duration / 250)));
  return Array.from(
    { length: count },
    (_, index) => ((index + 0.5) * duration) / count / 1000,
  );
}

export function dragTarget(
  x: number,
  width: number,
  range: TrimRange,
  trim: boolean,
): DragTarget {
  if (!trim) return "playhead";
  const left = (width * range.start) / range.duration;
  const right = (width * range.end) / range.duration;
  if (x >= left - 26 && x <= left + 5 && x <= (left + right) / 2)
    return "start";
  if (x >= right - 5 && x <= right + 26) return "end";
  return "playhead";
}

export function dragTime(
  target: DragTarget,
  origin: number,
  delta: number,
  width: number,
  range: TrimRange,
) {
  const ms = Math.round(origin + (delta * range.duration) / width);
  const lower = target === "end" ? range.start + 1 : 0;
  const upper = target === "start" ? range.end - 1 : range.duration;
  return Math.min(upper, Math.max(lower, ms));
}
