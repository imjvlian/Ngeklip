import type { VideoPlayer } from "expo-video";
import { Platform } from "react-native";
import { api } from "./ai-client";
import { previewBuffer, type Preferences } from "./preferences";

export function previewMemory() {
  try {
    return api?.speechMemory?.();
  } catch {
    return undefined;
  }
}

// Sample once per player. Never resize a live buffer during playback.
export function deviceBuffer(
  role: Parameters<typeof previewBuffer>[0],
  mode: Preferences["preview"] = "Hemat",
) {
  return previewBuffer(
    role,
    mode,
    role === "probe" ? undefined : previewMemory(),
  );
}

// These players never become audible. Keep the main and appended audio tracks intact.
export function silentPreview(player: VideoPlayer, role: "layer" | "probe") {
  player.muted = true;
  if (Platform.OS === "android") player.audioTrack = null;
  player.bufferOptions = deviceBuffer(role);
}
