import { z } from "zod";
import {
  audioSchema,
  audioTracks,
  MAX_TRACKS,
  trackSchema,
  withTracks,
  type Audio,
  type Track,
} from "./audio.ts";

// Only mix controls belong in a template. Keep nested effects strict as well.
const levels = audioSchema.shape.source;
const mix = z.strictObject({
  volume: levels.shape.volume,
  muted: levels.shape.muted,
  fadeIn: levels.shape.fadeIn,
  fadeOut: levels.shape.fadeOut,
  sound: levels.shape.sound.unwrap().strict().optional(),
});
const slot = mix
  .extend({
    kind: trackSchema.shape.kind,
    start: trackSchema.shape.start,
    inPoint: trackSchema.shape.inPoint.unwrap(),
    outPoint: trackSchema.shape.outPoint.unwrap(),
    beatsHidden: trackSchema.shape.beatsHidden,
  })
  .refine((t) => t.inPoint < t.outPoint);
export const templateAudioSchema = z.strictObject({
  source: mix,
  ducking: audioSchema.shape.ducking,
  tracks: z.array(slot).max(MAX_TRACKS),
});
export type TemplateAudio = z.infer<typeof templateAudioSchema>;

export function captureAudio(audio: Audio): TemplateAudio {
  const parsed = audioSchema.parse(audio);
  return templateAudioSchema.parse({
    source: levels.parse(parsed.source),
    ducking: parsed.ducking,
    tracks: audioTracks(parsed).map((t) => ({
      ...levels.parse(t),
      start: t.start,
      kind: t.kind,
      inPoint: t.inPoint ?? 0,
      outPoint: t.outPoint ?? t.duration,
      beatsHidden: t.beatsHidden,
    })),
  });
}

export function restoreAudio(
  layout: TemplateAudio,
  tracks: readonly Track[],
): Audio {
  const { source, ducking, tracks: slots } = templateAudioSchema.parse(layout);
  if (tracks.length !== slots.length)
    throw new RangeError("Jumlah trek audio tidak sesuai dengan template.");

  const replacements = slots.map((settings, i) => {
    // Replacement media own the actual duration, attribution and waveform.
    // Discard their old mix even when the template omits optional controls.
    const { sound, kind, beatsHidden, ...media } = tracks[i];
    const outPoint = Math.min(settings.outPoint, media.duration);
    const length = Math.min(settings.outPoint - settings.inPoint, outPoint);
    return {
      ...media,
      ...settings,
      // Slide the window earlier before shortening it. Never move its
      // timeline start, which also sets the onset of voice ducking.
      inPoint: outPoint - length,
      outPoint,
    };
  });
  return audioSchema.parse(withTracks({ source, ducking }, replacements));
}
