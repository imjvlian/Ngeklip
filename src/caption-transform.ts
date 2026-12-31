export function snapAxis(value: number, dimension: number, inset = 0.04) {
  "worklet";
  if (Math.abs(value * dimension - dimension / 2) <= 5) return 0.5;
  return Math.min(1 - inset, Math.max(inset, value));
}

export function fitScale(value: number) {
  "worklet";
  return Math.max(0.4, Math.min(3, value));
}

export function wrapAngle(degrees: number) {
  "worklet";
  const angle = ((((degrees + 180) % 360) + 360) % 360) - 180;
  return Math.abs(angle) < 2 ? 0 : angle;
}

// Only snap the gesture itself. Other keyframes keep their relative angles.
export function snapRotation(degrees: number) {
  "worklet";
  const angle = wrapAngle(degrees);
  const nearest = Math.round(angle / 45) * 45;
  return Math.abs(nearest - angle) <= 2 ? wrapAngle(nearest) : angle;
}
