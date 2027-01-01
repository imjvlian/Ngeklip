// Keep just the latest preview. Release commits synchronously from the gesture.
export function gestureFrame(
  request = requestAnimationFrame,
  revoke = cancelAnimationFrame,
) {
  let frame: number | undefined;
  let pending: (() => void) | undefined;
  function draw() {
    frame = undefined;
    const next = pending;
    pending = undefined;
    next?.();
  }
  function cancel() {
    if (frame !== undefined) revoke(frame);
    pending = undefined;
    frame = undefined;
  }
  return {
    queue(next: () => void) {
      pending = next;
      frame ??= request(draw);
    },
    cancel,
    flush() {
      const next = pending;
      cancel();
      next?.();
    },
  };
}
