// Rates are sampled in source time, shared by preview, trimming and Media3.
export type Speed =
  number | [number, number, number] | { steps: [number, number][] };
export function speedMap(length: number, speed: Speed = 1) {
  const sampled =
    typeof speed === "object" && !Array.isArray(speed)
      ? speed.steps.filter(([start]) => start < length)
      : undefined;
  const count =
    sampled?.length ||
    (Array.isArray(speed)
      ? Math.max(1, Math.min(16, Math.floor(length / 100)))
      : 1);
  let elapsed = 0;
  const steps: { start: number; rate: number; output: number }[] = [];
  for (let i = 0; i < count; i++) {
    const start = sampled?.[i]?.[0] ?? Math.round((i * length) / count);
    const end = sampled
      ? (sampled[i + 1]?.[0] ?? length)
      : Math.round(((i + 1) * length) / count);
    const t = ((i + 0.5) * 2) / count;
    const j = Math.floor(t);
    const rate =
      typeof speed === "number"
        ? speed
        : Array.isArray(speed)
          ? speed[j] + (speed[j + 1] - speed[j]) * (t - j)
          : speed.steps[i][1];
    steps.push({ start, rate, output: elapsed });
    elapsed += (end - start) / rate;
  }
  const duration = length ? Math.max(1, Math.round(elapsed)) : 0;
  function stepAt(source: number) {
    for (let i = steps.length - 1; i > 0; i--)
      if (steps[i].start <= source) return steps[i];
    return steps[0];
  }
  return {
    steps,
    duration,
    stepAt,
    toOutput(source: number) {
      if (source >= length) return duration;
      const s = stepAt(source);
      return Math.max(
        0,
        Math.min(
          duration - 1,
          Math.round(s.output + (source - s.start) / s.rate),
        ),
      );
    },
    toSource(output: number) {
      if (output >= duration) return length;
      let i = steps.length - 1;
      while (i > 0 && steps[i].output > output) i--;
      const s = steps[i];
      return Math.max(
        0,
        Math.min(
          length - 1,
          Math.round(s.start + (output - s.output) * s.rate),
        ),
      );
    },
  };
}
