import { parseTimestamp, type ClipRange } from "./vod.ts";
import type { Cue } from "./transcript";

export type Replay = [number, number, number];
export type Signals = {
  status: string;
  duration?: number;
  cues?: Cue[];
  language?: string;
  heat?: Replay[];
};
export type CaptionLanguage = "auto" | "id" | "en";
export function parseWindow(from: string, to: string): ClipRange | undefined {
  if (!from.trim() && !to.trim()) return;
  const startMs = from.trim() ? parseTimestamp(from) : 0;
  const endMs = parseTimestamp(to);
  if (startMs >= endMs || endMs - startMs > 3600000 || endMs > 604800000)
    throw new RangeError();
  return { startMs, endMs };
}
export function replayLevel(heat: Replay[], start: number, end: number) {
  let peak: number | undefined;
  for (const [a, b, v] of heat)
    if (a < end && b > start) peak = Math.max(peak ?? 0, v);
  return peak;
}
export function replayBars(heat: Replay[], start: number, end: number) {
  return Array.from({ length: 36 }, (_, i) =>
    replayLevel(
      heat,
      start + ((end - start) * i) / 36,
      start + ((end - start) * (i + 1)) / 36,
    ),
  );
}
export function sourceSignals(data: Signals, range?: ClipRange) {
  const known =
    Number.isSafeInteger(data.duration) && data.duration! > 0
      ? data.duration
      : undefined;
  const start = range?.startMs ?? 0;
  const end = range?.endMs ?? known ?? Infinity;
  if ((known && start >= known) || (known && end > known + 250))
    throw new RangeError();
  const heat = (data.heat ?? [])
    .filter(
      ([a, b, v]) =>
        Number.isSafeInteger(a) &&
        Number.isSafeInteger(b) &&
        a >= 0 &&
        a < b &&
        v >= 0 &&
        v <= 1 &&
        Number.isFinite(v) &&
        a < end &&
        b > start,
    )
    .slice(0, 1000);
  const cues: Cue[] = [];
  for (const [a, b, text] of (data.cues ?? [])
    .slice()
    .sort((x, y) => x[0] - y[0])) {
    if (
      !Number.isSafeInteger(a) ||
      !Number.isSafeInteger(b) ||
      a < 0 ||
      a >= b ||
      a >= end ||
      b <= start ||
      typeof text !== "string" ||
      !text.trim() ||
      text.length > 4096
    )
      continue;
    const from = Math.max(start, a),
      to = Math.min(end, b);
    const previous = cues.at(-1);
    if (previous && previous[0] === from) continue;
    if (previous && previous[1] > from) previous[1] = from;
    cues.push([from, to, text.trim()]);
  }
  const duration = known ?? cues.at(-1)?.[1] ?? 0;
  return {
    heat,
    cues,
    duration: Math.max(duration, cues.at(-1)?.[1] ?? 0),
    language: data.language ?? "auto",
  };
}
