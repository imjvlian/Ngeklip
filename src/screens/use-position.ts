import { useEventListener } from "expo";
import type { VideoPlayer } from "expo-video";
import { useState } from "react";

// Android emits a fresh event even while paused. Keep the primitive time so
// identical ticks do not rerender the canvas, gestures and all timeline rows.
export function usePosition(player: VideoPlayer) {
  const [ms, setMs] = useState(() =>
    Math.max(0, Math.round(player.currentTime * 1000)),
  );
  useEventListener(player, "timeUpdate", ({ currentTime }) => {
    setMs(Math.max(0, Math.round(currentTime * 1000)));
  });
  return ms;
}
