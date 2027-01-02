import { z } from "zod";

export const configSchema = z.strictObject({
  version: z.literal(1),
  revision: z.int().positive(),
  announcement: z
    .string()
    .trim()
    .max(180)
    .regex(/^[^\u0000-\u001F\u007F]*$/),
  youtubeAnalysis: z.boolean(),
  interstitial: z.boolean(),
  rewarded: z.boolean(),
});
export type ContentConfig = z.infer<typeof configSchema>;
export const defaults: ContentConfig = {
  version: 1,
  revision: 1,
  announcement: "",
  youtubeAnalysis: true,
  interstitial: true,
  rewarded: true,
};

export function readConfig(raw: string, previous?: ContentConfig) {
  if (raw.length > 4096) throw Error("Config too large");
  const value = configSchema.parse(JSON.parse(raw));
  if (
    previous &&
    (value.revision < previous.revision ||
      (value.revision === previous.revision &&
        JSON.stringify(value) !== JSON.stringify(previous)))
  )
    throw Error("Invalid revision");
  return value;
}
