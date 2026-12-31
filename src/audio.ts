import { z } from "zod";
import { assetInfo, digest } from "./audio-catalog.ts";

export const soundPresets = {
  clean: "Asli",
  clarity: "Jernih",
  bass: "Bas",
  phone: "Telepon",
  echo: "Gema",
  room: "Ruang",
} as const;
export type SoundPreset = keyof typeof soundPresets;
const soundSchema = z.object({
  preset: z.enum(Object.keys(soundPresets) as SoundPreset[]),
  mix: z.number().min(0).max(1),
  noise: z.enum(["off", "soft", "strong"]),
});
export type Sound = z.infer<typeof soundSchema>;
export const dry: Sound = { preset: "clean", mix: 0.75, noise: "off" };
export function processesSound(levels?: Levels) {
  const fx = levels?.sound;
  return !!fx && (fx.noise !== "off" || (fx.preset !== "clean" && fx.mix > 0));
}
const levelSchema = z.object({
  sound: soundSchema.optional(),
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
export const MAX_TRACKS = 6;
export const trackSchema = levelSchema
  .extend({
    origin: z.enum(["Myinstants", "Ngeklip", "Perangkat"]).optional(),
    catalog: assetInfo.extend({ sha256: digest }).optional(),
    uri: audioKey,
    kind: z.enum(["music", "voice"]).optional(),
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
  );
export const audioSchema = z
  .object({
    source: levelSchema,
    track: trackSchema.optional(),
    tracks: z.array(trackSchema).max(MAX_TRACKS).optional(),
    ducking: z.boolean().optional(),
  })
  .refine(
    (a) =>
      !(a.track && a.tracks) &&
      (!a.tracks ||
        new Set(a.tracks.map((t) => t.uri)).size === a.tracks.length),
  );
export type Audio = z.infer<typeof audioSchema>;
export type Track = NonNullable<Audio["track"]>;
export function audioTracks(audio?: Audio): Track[] {
  return audio?.tracks ?? (audio?.track ? [audio.track] : []);
}
export function withTracks(audio: Audio, tracks: Track[]): Audio {
  const { source, ducking } = audio;
  const mix = ducking === undefined ? { source } : { source, ducking };
  return tracks.length === 1
    ? { ...mix, track: tracks[0] }
    : { ...mix, tracks };
}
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
// Follow the voice clip window, independent of player state and seek direction.
export function duckGain(audio: Audio, time: number, duration: number) {
  if (!audio.ducking) return 1;
  let factor = 1;
  for (const t of audioTracks(audio)) {
    if (t.kind !== "voice" || t.muted || !t.volume || t.start >= duration)
      continue;
    const end = Math.min(duration, t.start + trackLength(t));
    const distance = Math.max(0, (t.start - time) / 150, (time - end) / 300);
    factor = Math.min(factor, 0.3 + 0.7 * distance);
  }
  return factor;
}
export function trackGain(
  audio: Audio,
  track: Track,
  time: number,
  duration: number,
) {
  const length = Math.min(trackLength(track), duration - track.start);
  return (
    gain(track, time - track.start, length) *
    (track.kind === "voice" ? 1 : duckGain(audio, time, duration))
  );
}
export function sourceGain(
  audio: Audio | undefined,
  time: number,
  duration: number,
) {
  return audio
    ? gain(audio.source, time, duration) * duckGain(audio, time, duration)
    : 1;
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
