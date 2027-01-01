import type { Preferences } from "./preferences";
import type { SpeechMemory } from "./speech-profile";

export function previewLimit(
  quality: Preferences["previewQuality"],
  memory: SpeechMemory | undefined,
  layered: boolean,
) {
  if (quality !== "Otomatis") return parseInt(quality, 10);
  if (
    !memory ||
    memory.low ||
    memory.totalMiB <= 4608 ||
    memory.availableMiB < 1024
  )
    return 360;
  const mid = memory.totalMiB <= 6656 || memory.availableMiB < 2048;
  if (mid) return layered ? 360 : 540;
  return layered ? 540 : 720;
}

// Physical short edge of the 9:16 composition. Never enlarge a small viewport.
export function previewLayout(height: number, density: number, limit: number) {
  const width = (height * 9) / 16;
  const scale = Math.max(1, (width * density) / limit);
  return {
    width: width / scale,
    height: height / scale,
    left: (width - width / scale) / 2,
    top: (height - height / scale) / 2,
    scale,
  };
}
