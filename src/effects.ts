import { z } from "zod";

// Persist stable identifiers. The order of this array in a project is the
// processing order, independent of the positions of the blocks on the timeline.
export const effectNames = {
  vhs: "VHS",
  grain: "Film Grain",
  oldTv: "Old TV",
  glitch: "Glitch",
  rgbSplit: "RGB Split",
  pixelate: "Pixelate",
  shake: "Shake",
  pulse: "Pulse",
  zoomPunch: "Zoom Punch",
  bloom: "Bloom",
  vignette: "Vignette",
  bars: "Cinematic Bars",
  flash: "Impact Flash",
  hitShake: "Hit Shake",
  speedLines: "Speed Lines",
  blur: "Gaussian Blur",
  motionBlur: "Motion Blur",
} as const;
export type EffectKind = keyof typeof effectNames;
export const categories: { name: string; kinds: EffectKind[] }[] = [
  { name: "Retro", kinds: ["vhs", "grain", "oldTv"] },
  { name: "Digital", kinds: ["glitch", "rgbSplit", "pixelate"] },
  { name: "Gerak", kinds: ["shake", "pulse", "zoomPunch"] },
  { name: "Sinematik", kinds: ["bloom", "vignette", "bars"] },
  { name: "Gaming", kinds: ["flash", "hitShake", "speedLines"] },
  { name: "Blur", kinds: ["blur", "motionBlur"] },
];

const effectSchema = z
  .object({
    kind: z.enum(Object.keys(effectNames) as EffectKind[]),
    start: z.int().nonnegative(),
    end: z.int().positive(),
    intensity: z.number().min(0).max(1),
  })
  .refine((e) => e.start < e.end);
export type VideoEffect = z.infer<typeof effectSchema>;

export function pasteAttributes(
  target: VideoEffect,
  source: VideoEffect,
): VideoEffect {
  return { ...target, kind: source.kind, intensity: source.intensity };
}

export function validStack(list: readonly VideoEffect[]) {
  if (list.length > 32) return false;
  // Overlap can only increase at a start. End times are exclusive.
  for (const { start, end } of list) {
    if (start >= end) return false;
    let n = 0;
    for (const e of list)
      if (e.start <= start && start < e.end && ++n > 4) return false;
  }
  return true;
}
export const effectsSchema = z.array(effectSchema).max(32).refine(validStack);

export function addEffect(
  list: VideoEffect[],
  kind: EffectKind,
  now: number,
  duration: number,
): VideoEffect[] | null {
  if (!Number.isSafeInteger(duration) || duration < 1 || !Number.isFinite(now))
    return null;
  const length =
    kind === "flash"
      ? 350
      : kind === "hitShake" || kind === "zoomPunch"
        ? 600
        : 2000;
  // At playback completion anchor the preset to the end, not a single millisecond.
  const start = Math.max(
    0,
    Math.round(now) >= duration - 1 ? duration - length : Math.round(now),
  );
  const next = [
    ...list,
    {
      kind,
      start,
      end: Math.min(duration, start + length),
      intensity: kind === "flash" ? 0.35 : 0.6,
    },
  ];
  return validStack(next) ? next : null;
}

// Trimming a project may move blocks outside its output. Keep them editable,
// but avoid allocating a shader pass for invisible or muted effects.
export function renderEffects(
  list: VideoEffect[] | undefined,
  duration: number,
) {
  return list?.filter((e) => e.intensity > 0 && e.start < duration) ?? [];
}
