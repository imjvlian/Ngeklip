export function snapAxis(value: number, dimension: number) {
  "worklet";
  if (Math.abs(value - 0.5) * dimension <= 5) return 0.5;
  return Math.min(0.96, Math.max(0.04, value));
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
