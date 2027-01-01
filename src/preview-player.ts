import type { VideoPlayer } from "expo-video";
import { Platform } from "react-native";
import { api } from "./ai-client";
import { previewBuffer, type Preferences } from "./preferences";

// Sample once per player. Never resize a live buffer during playback.
export function deviceBuffer(
  role: Parameters<typeof previewBuffer>[0],
  mode: Preferences["preview"] = "Hemat",
) {
  let memory;
  try {
    if (role !== "probe") memory = api?.speechMemory?.();
  } catch {
    // Older installations use the smaller targets.
  }
  return previewBuffer(role, mode, memory);
}

// These players never become audible. Keep the main and appended audio tracks intact.
export function silentPreview(player: VideoPlayer, role: "layer" | "probe") {
  player.muted = true;
  if (Platform.OS === "android") player.audioTrack = null;
  player.bufferOptions = deviceBuffer(role);
}
