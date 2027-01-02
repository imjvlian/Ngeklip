import type { Preferences } from "./preferences";
import type { SpeechMemory } from "./speech-profile";

export type StartPath = "gallery" | "youtube" | "demo";
export const profiles = {
  light: {
    preview: "Hemat",
    previewQuality: "360p",
    resolution: "720p",
    fps: "30",
    bitrate: "Otomatis",
  },
  balanced: {
    preview: "Seimbang",
    previewQuality: "Otomatis",
    resolution: "1080p",
    fps: "30",
    bitrate: "Otomatis",
  },
} as const satisfies Record<string, Partial<Preferences>>;

export function recommendProfile(memory?: SpeechMemory): keyof typeof profiles {
  return memory &&
    (memory.low || memory.totalMiB <= 4608 || memory.availableMiB < 1024)
    ? "light"
    : "balanced";
}

export async function setupAnalysis(
  selected: { provider: string; model: string } | undefined,
  freeProviders: string[],
  saved: (provider: string) => Promise<boolean>,
) {
  const candidates = new Set([
    ...freeProviders,
    ...(selected ? [selected.provider] : []),
  ]);
  const connected = new Set<string>();
  let failed = false;
  for (const provider of candidates) {
    try {
      if (await saved(provider)) connected.add(provider);
    } catch {
      failed = true;
    }
  }
  if (selected && connected.has(selected.provider))
    return { state: "selected", model: selected.model } as const;
  if (freeProviders.some((id) => connected.has(id)))
    return { state: "free" } as const;
  return { state: failed ? "error" : "missing" } as const;
}
