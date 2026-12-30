import type { VideoPlayer } from "expo-video";
import { useState, useLayoutEffect } from "react";

// Android emits a fresh event even while paused. Keep the primitive time so
// identical ticks do not rerender the canvas, gestures and all timeline rows.
export function usePosition(player: VideoPlayer, enabled = true) {
  const [ms, setMs] = useState(0);
  useLayoutEffect(() => {
    if (!enabled) return;
    function update({ currentTime }: { currentTime: number }) {
      setMs(Math.max(0, Math.round(currentTime * 1000)));
    }
    const subscription = player.addListener("timeUpdate", update);
    update(player);
    return () => subscription.remove();
  }, [player, enabled]);
  return enabled ? ms : 0;
}
