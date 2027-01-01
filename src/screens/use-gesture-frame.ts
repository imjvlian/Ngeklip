import { useLayoutEffect, useState } from "react";
import { gestureFrame } from "../gesture-frame";

export function useGestureFrame() {
  const [frame] = useState(() => gestureFrame());
  useLayoutEffect(() => frame.cancel, [frame]);
  return frame;
}
