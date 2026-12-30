import { z } from "zod";

const levelSchema = z.object({
  volume: z.number().min(0).max(1),
  muted: z.boolean(),
  fadeIn: z.int().min(0).max(30000),
  fadeOut: z.int().min(0).max(30000),
});
export const audioKey = z
  .string()
  .regex(
    /^audio:[a-zA-Z0-9_-]{1,90}\.(m4a|mp3|wav|flac|aac|ogg|opus|webm|mp4)$/,
  );
export const audioSchema = z.object({
  source: levelSchema,
  track: levelSchema
    .extend({
      uri: audioKey,
      name: z.string().min(1).max(255),
      duration: z.int().positive(),
      inPoint: z.int().nonnegative().optional(),
      outPoint: z.int().positive().optional(),
      start: z.int().nonnegative(),
      beats: z.array(z.int().nonnegative()).max(20000).optional(),
      beatsHidden: z.boolean().optional(),
      peaks: z.array(z.number().min(0).max(1)).max(64),
    })
    .refine(
      (t) =>
        (t.inPoint ?? 0) < (t.outPoint ?? t.duration) &&
        (t.outPoint ?? t.duration) <= t.duration &&
        (!t.beats ||
          t.beats.every(
            (ms, i, all) => ms < t.duration && (!i || ms > all[i - 1]),
          )),
    )
    .optional(),
});
export type Audio = z.infer<typeof audioSchema>;
export type Track = NonNullable<Audio["track"]>;
export function trackLength(t: Track) {
  return (t.outPoint ?? t.duration) - (t.inPoint ?? 0);
}
export type Levels = Audio["source"];
export const defaults: Levels = {
  volume: 1,
  muted: false,
  fadeIn: 0,
  fadeOut: 0,
};

export function gain(levels: Levels, time: number, duration: number) {
  if (levels.muted || time < 0 || time >= duration) return 0;
  return (
    levels.volume *
    Math.min(
      1,
      levels.fadeIn ? time / levels.fadeIn : 1,
      levels.fadeOut ? (duration - time) / levels.fadeOut : 1,
    )
  );
}
export function sourceGain(
  audio: Audio | undefined,
  time: number,
  duration: number,
) {
  return audio ? gain(audio.source, time, duration) : 1;
}
export function outputTime(
  segments: readonly { start: number; end: number }[],
  ms: number,
) {
  let output = 0;
  for (const segment of segments) {
    if (ms < segment.start) break;
    output += Math.min(ms, segment.end) - segment.start;
    if (ms < segment.end) break;
  }
  return output;
}
