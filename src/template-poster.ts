import type { VideoPlayer, VideoThumbnail } from "expo-video";

// A paused player can be ready before its TextureView displays the first frame.
export function templatePoster(
  player: Pick<VideoPlayer, "generateThumbnailsAsync">,
  sourceMs: number,
  display: (frame?: VideoThumbnail) => void,
) {
  let active = true;
  let held: VideoThumbnail | undefined;
  const timer = setTimeout(async () => {
    try {
      const [frame] = await player.generateThumbnailsAsync([sourceMs / 1000], {
        maxWidth: 360,
        maxHeight: 640,
      });
      if (!active) return frame?.release();
      held = frame;
      display(frame);
    } catch {
      // Playback can still recover even when the device cannot extract a poster.
    }
  }, 450);
  return () => {
    active = false;
    clearTimeout(timer);
    if (held) {
      display(undefined);
      held.release();
      held = undefined;
    }
  };
}
