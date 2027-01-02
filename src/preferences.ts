import { z } from "zod";
import { effectNames, type EffectKind } from "./effects.ts";

export const previewQualities = ["Otomatis", "360p", "540p", "720p"] as const;

export const preferences = z.strictObject({
  favoriteEffects: z
    .array(z.enum(Object.keys(effectNames) as EffectKind[]))
    .transform((items) => Array.from(new Set(items)))
    .catch([]),
  bio: z.string().trim().max(140).catch(""),
  displayName: z.string().trim().min(1).max(40).catch("Pengguna lokal"),
  promo: z.boolean().catch(false),
  news: z.boolean().catch(false),
  updates: z.boolean().catch(false),
  pushConsent: z.boolean().catch(false),
  usageStats: z.boolean().catch(false),
  errorStats: z.boolean().catch(false),
  preview: z.enum(["Hemat", "Seimbang", "Lancar"]).catch("Seimbang"),
  previewQuality: z.enum(previewQualities).catch("Otomatis"),
  proxyMode: z.enum(["Otomatis", "Nonaktif"]).catch("Otomatis"),
  resolution: z.enum(["720p", "1080p"]).catch("1080p"),
  fps: z.enum(["24", "30", "60"]).catch("30"),
  bitrate: z
    .enum(["Otomatis", "4 Mbps", "8 Mbps", "12 Mbps"])
    .catch("Otomatis"),
  format: z.literal("MP4 · H.264/AAC").catch("MP4 · H.264/AAC"),
});
export type Preferences = z.infer<typeof preferences>;

export function readPreferences(raw: string | null): Preferences {
  try {
    return preferences.parse(JSON.parse(raw ?? "{}"));
  } catch {
    return preferences.parse({});
  }
}

export function bufferFor(mode: Preferences["preview"]) {
  const [mb, seconds] = { Hemat: [8, 6], Seimbang: [16, 12], Lancar: [32, 20] }[
    mode
  ];
  return {
    maxBufferBytes: mb * 1024 * 1024,
    preferredForwardBufferDuration: seconds,
  };
}

export function previewBuffer(
  role: "main" | "layer" | "probe",
  mode: Preferences["preview"],
  memory?: import("./speech-profile").SpeechMemory,
) {
  const limited =
    !memory ||
    memory.low ||
    memory.totalMiB <= 4608 ||
    memory.availableMiB < 1024;
  const normal = bufferFor(mode);
  const [mb, seconds] =
    role === "probe"
      ? [1, 1]
      : role === "layer"
        ? limited
          ? [2, 3]
          : [4, 6]
        : limited
          ? { Hemat: [4, 3], Seimbang: [8, 6], Lancar: [12, 9] }[mode]
          : [
              normal.maxBufferBytes / 1048576,
              normal.preferredForwardBufferDuration,
            ];
  return {
    maxBufferBytes: mb * 1048576,
    preferredForwardBufferDuration: seconds,
    prioritizeTimeOverSizeThreshold: false,
    minBufferForPlayback: 0.5,
  };
}

export function formatSpace(bytes: number | null) {
  if (bytes === null || !Number.isFinite(bytes) || bytes < 0)
    return "Tidak tersedia";
  if (bytes === 0) return "0 B";
  const unit = Math.min(3, Math.max(0, Math.floor(Math.log2(bytes) / 10)));
  return (
    (bytes / 1024 ** unit).toLocaleString("id-ID", {
      maximumFractionDigits: 1,
    }) +
    " " +
    ["B", "KiB", "MiB", "GiB"][unit]
  );
}
