import { z } from "zod";
import type { ProjectDocument } from "./clip";
import type { Cue, Transcript } from "./transcript";
import { audioTracks } from "./audio.ts";
import { visibleBeats } from "./beats.ts";

export const effects = [
  "pop",
  "bounce",
  "fade",
  "up",
  "down",
  "zoomIn",
  "zoomOut",
  "type",
  "karaoke",
  "highlight",
  "glow",
  "beat",
] as const;
export const animationSchema = z.object({
  effect: z.enum(effects),
  duration: z.int().min(100).max(1500),
  intensity: z.number().min(0.25).max(1),
  easing: z.enum(["linear", "out", "smooth"]),
  accent: z.enum(["#FF76B5", "#FFD057", "#CD9BFF", "#FFB18F"]),
});
export type Animation = z.infer<typeof animationSchema>;
export const initialAnimation: Animation = {
  effect: "pop",
  duration: 400,
  intensity: 0.75,
  easing: "out",
  accent: "#FF76B5",
};
export function subtitleBeats(doc: ProjectDocument) {
  for (const track of audioTracks(doc.audio)) {
    if (track.muted || track.volume === 0) continue;
    const beats = visibleBeats(track, doc.subtitles?.duration ?? 0);
    if (beats.length) return beats;
  }
  return [];
}
function sample(a: Animation, t: number) {
  const { effect, intensity: k, easing } = a;
  const p =
    easing === "linear"
      ? t
      : easing === "out"
        ? 1 - (1 - t) ** 2
        : t * t * (3 - 2 * t);
  const r = (1 - p) * k;
  let scale = 1,
    y = 0,
    alpha = 1,
    glow = 0;
  switch (effect) {
    case "pop":
      scale = 1 + r * (1.3 * p - 0.45);
      break;
    case "bounce":
      y = -26 * r * Math.abs(Math.sin(p * Math.PI * 2));
      break;
    case "fade":
      alpha = p;
      break;
    case "up":
    case "down":
      y = (effect === "up" ? 1 : -1) * 30 * r;
      alpha = p;
      break;
    case "zoomIn":
    case "zoomOut":
      scale = 1 + (effect === "zoomIn" ? -1 : 1) * 0.5 * r;
      break;
    case "glow":
      glow = 4 * k + 7 * r;
      break;
    case "beat":
      scale = 1 + 0.23 * r;
      break;
  }
  return { scale, y, alpha, glow, p };
}
function wordEvents([start, end, text]: Cue, transcript?: Transcript) {
  const words = Array.from(text.matchAll(/\S+/gu));
  const rows = transcript?.timing === "word" ? transcript.cues : [];
  let lo = 0,
    hi = rows.length;
  while (lo < hi) {
    const mid = (lo + hi) >>> 1;
    if (rows[mid][0] < start) lo = mid + 1;
    else hi = mid;
  }
  const exact = words.every((w, i) => {
    const row = rows[lo + i];
    return row && row[0] < end && row[2].trim() === w[0];
  });
  return words.map((w, i) => [
    exact
      ? rows[lo + i][0]
      : start + Math.floor(((end - start) * i) / words.length),
    w.index!,
    w.index! + w[0].length,
  ]);
}
const Segmenter = (
  Intl as unknown as {
    Segmenter?: new () => {
      segment: (s: string) => Iterable<{ index: number; segment: string }>;
    };
  }
).Segmenter;
const segmenter = Segmenter ? new Segmenter() : undefined;
function characters(text: string) {
  if (segmenter)
    return Array.from(
      segmenter.segment(text),
      (v) => v.index + v.segment.length,
    );
  let n = 0;
  return Array.from(text, (ch) => (n += ch.length));
}
export function animationPlan(doc: ProjectDocument) {
  const track = doc.subtitles,
    a = track?.animation;
  if (!track || !a) return;
  const words = a.effect === "karaoke" || a.effect === "highlight";
  const transcript =
    doc.transcript?.timeline === track.timeline ? doc.transcript : undefined;
  return {
    ...a,
    samples: Array.from({ length: 61 }, (_, i) => sample(a, i / 60)),
    beats: a.effect === "beat" ? subtitleBeats(doc) : [],
    words: words ? track.cues.map((c) => wordEvents(c, transcript)) : undefined,
    letters:
      a.effect === "type" ? track.cues.map((c) => characters(c[2])) : undefined,
  };
}
export type AnimationPlan = NonNullable<ReturnType<typeof animationPlan>>;
export function subtitleFrame(
  plan: AnimationPlan,
  cue: Cue,
  index: number,
  ms: number,
) {
  const [start, end, text] = cue;
  let elapsed = ms - start,
    duration = Math.min(plan.duration, end - start);
  if (plan.effect === "beat") {
    let l = 0,
      h = plan.beats.length;
    while (l < h) {
      const mid = (l + h) >>> 1;
      if (plan.beats[mid] <= ms) l = mid + 1;
      else h = mid;
    }
    elapsed = l ? ms - plan.beats[l - 1] : plan.duration;
    duration = plan.duration;
  } else if (
    plan.effect === "fade" ||
    plan.effect === "up" ||
    plan.effect === "down"
  ) {
    elapsed = Math.min(elapsed, end - ms);
    duration = Math.min(duration, (end - start) / 2);
  } else if (plan.effect === "type")
    duration = Math.min(duration, (end - start) * 0.8);
  const frame =
    plan.samples[Math.round(60 * Math.max(0, Math.min(1, elapsed / duration)))];
  const letters = plan.letters?.[index];
  const caption = letters?.length
    ? text.slice(
        0,
        letters[
          Math.min(letters.length - 1, Math.floor(frame.p * letters.length))
        ],
      )
    : text;
  let from = 0,
    to = 0;
  for (const [at, a, b] of plan.words?.[index] ?? []) {
    if (at > ms) break;
    from = plan.effect === "karaoke" ? 0 : a;
    to = b;
  }
  return { ...frame, caption, from, to, accent: plan.accent };
}
export type SubtitleFrame = ReturnType<typeof subtitleFrame>;
