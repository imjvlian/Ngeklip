import { cameraSchema, type Camera } from "./camera.ts";

type Face = [x: number, y: number, width: number, mouth: number];
type Sample = { ms: number; faces: Face[] };
export type SpeakerScan = { aspect: number; samples: Sample[] };
type Candidate = { face: Face; activity: number };

const proximity = (a: Face, b: Face) => Math.hypot(a[0] - b[0], a[1] - b[1]);

// Visual estimate only. The nearest matching box retains its mouth motion
// history. Give the current speaker a lead to avoid switching on a single
// noisy landmark. Face coordinates and landmarks never enter the project.
function speaker(faces: Face[], prior: Candidate[], current?: Face) {
  const remaining = [...prior];
  return faces
    .map((face) => {
      remaining.sort(
        (a, b) => proximity(a.face, face) - proximity(b.face, face),
      );
      const old =
        remaining.length && proximity(remaining[0].face, face) < 0.14
          ? remaining.shift()
          : undefined;
      const change =
        old && old.face[3] >= 0 && face[3] >= 0
          ? Math.min(0.15, Math.abs(old.face[3] - face[3]))
          : 0;
      const activity = 0.6 * (old?.activity ?? 0) + 0.4 * change;
      const stable = current && proximity(face, current) < 0.13;
      const score =
        activity + Math.min(0.025, face[2] * 0.08) + (stable ? 0.068 : 0);
      return { face, activity, score };
    })
    .sort((a, b) => b.score - a.score);
}

export function reframeSpeaker(
  source: { start: number; end: number; fit: Camera["fit"] },
  scan: SpeakerScan,
): Camera | undefined {
  const ratio = scan.aspect / (9 / 16);
  if (
    !Number.isFinite(ratio) ||
    ratio < 0.2 ||
    ratio > 5 ||
    scan.samples.length < 2
  )
    return;
  // Start with a contained image so the edges of a landscape source remain
  // available. Increase scale slightly on narrow sources to allow some pan.
  const zoom = Math.max(1.32, ratio, 1 / ratio);
  const w = Math.min(1, ratio),
    h = Math.min(1, 1 / ratio);
  const safe = (offset: number, extent: number) => {
    const limit = Math.max(0, (extent - 1 / zoom) / 2);
    return Math.max(-limit, Math.min(limit, offset * extent));
  };
  let current: Face | undefined;
  let prior: Candidate[] = [];
  let lost = 0,
    seen = 0,
    dx = 0,
    dy = 0;
  const points: Camera["points"] = [];
  for (const { ms, faces } of scan.samples) {
    prior = speaker(faces, prior, current);
    const face = prior[0]?.face;
    if (face) {
      const x = safe(0.5 - face[0], w),
        y = safe(0.5 - face[1], h);
      const alpha = !current ? 1 : proximity(current, face) > 0.14 ? 0.92 : 0.5;
      dx += (x - dx) * alpha;
      dy += (y - dy) * alpha;
      if (!seen)
        for (const p of points) {
          p[1] = dx;
          p[2] = dy;
        }
      seen++;
      current = face;
    } else lost++;
    points.push([ms, dx, dy]);
  }
  if (seen < 2 || seen < points.length * 0.2) return;
  return cameraSchema.parse({
    ...source,
    mode: "speaker",
    speakerZoom: zoom,
    strength: 1,
    x: 0.5,
    y: 0.5,
    lost,
    points,
  });
}
