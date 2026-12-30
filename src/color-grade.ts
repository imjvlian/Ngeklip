import { z } from "zod";

export const channels = [
  "brightness",
  "contrast",
  "saturation",
  "exposure",
  "temperature",
  "tint",
  "highlights",
  "shadows",
] as const;
export type Channel = (typeof channels)[number];

export const presets = [
  "Asli",
  "Hangat",
  "Sejuk",
  "Pudar",
  "Tegas",
  "Mono",
] as const;
type Preset = (typeof presets)[number];
const looks: Record<Preset, Partial<Record<Channel, number>>> = {
  Asli: {},
  Hangat: { temperature: 50, tint: 10, saturation: 15, highlights: -15 },
  Sejuk: { temperature: -50, tint: -8, contrast: 10, shadows: 10 },
  Pudar: { contrast: -20, saturation: -30, shadows: 25, temperature: 10 },
  Tegas: { contrast: 30, saturation: 25, shadows: -12, highlights: -10 },
  Mono: { saturation: -100 },
};
export const gradeSchema = z.object({
  preset: z.enum(presets),
  intensity: z.int().min(0).max(100),
  adjustments: z.partialRecord(z.enum(channels), z.int().min(-100).max(100)),
});
export type Grade = z.infer<typeof gradeSchema>;
export const neutral: Grade = {
  preset: "Asli",
  intensity: 100,
  adjustments: {},
};

// Only the preset is attenuated. Manual corrections survive preset changes.
export function colorValues(grade?: Grade) {
  if (!grade) return undefined;
  const look = looks[grade.preset];
  const values = channels.map((key) => {
    const value =
      ((look[key] ?? 0) * grade.intensity) / 100 +
      (grade.adjustments[key] ?? 0);
    return Math.min(100, Math.max(-100, value));
  });
  return values.some(Boolean) ? values : undefined;
}
