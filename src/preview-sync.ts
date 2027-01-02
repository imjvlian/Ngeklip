import type { Pip, Transform } from "./video-layers";

// Keep the decoder clock independent of the geometry of a fixed overlay.
export function pipLayoutTime(clip: Pip, time: number, live?: Transform) {
  const transform = live ?? clip.transform;
  return clip.layerMotion || transform.end || transform.points?.length
    ? time
    : 0;
}

// Poll each independent decoder about every 100 ms during steady playback.
// A 10 ms margin keeps slightly early 10 Hz timeline ticks from being skipped.
// The timeline still updates every frame for overlays and gain automation.
export function previewClock() {
  let checkedAt = -Infinity;
  let checkedMs = 0;
  let lastMs = 0;
  let lastRate = 1;
  return {
    reset() {
      checkedAt = -Infinity;
    },
    due(ms: number, rate: number, now: number) {
      const elapsed = now - checkedAt;
      const rewind = ms < lastMs;
      lastMs = ms;
      if (
        !rewind &&
        rate === lastRate &&
        elapsed >= 0 &&
        elapsed < 90 &&
        Math.abs(ms - checkedMs - elapsed * rate) < 100
      )
        return false;
      checkedMs = ms;
      checkedAt = now;
      lastRate = rate;
      return true;
    },
  };
}
