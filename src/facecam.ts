import { projectSchema, type FrameCrop, type ProjectDocument } from "./clip.ts";
import { clipDuration } from "./timeline.ts";

type Face = [number, number, number, number]; // center x/y, width and height
export type FacecamScan = {
  duration: number;
  aspect: number;
  samples: { movement: number; detail: number; faces: Face[] }[];
};

// Always extract a 4:3 window. Its visible height in a 9:16 layer is 27/64.
export const facecamHeight = 27 / 64;
const clamp = (x: number, max: number) => Math.max(0, Math.min(x, max));
function windowAt(x: number, y: number, w: number, h: number): FrameCrop {
  const left = clamp(x - w / 2, 1 - w),
    top = clamp(y - h / 2, 1 - h);
  return { left, top, right: left + w, bottom: top + h };
}

export function correctFacecam(c: FrameCrop, dx = 0, dy = 0, zoom = 1) {
  const w = c.right - c.left,
    h = c.bottom - c.top;
  const factor = Math.max(
    0.055 / w,
    0.055 / h,
    Math.min(1 / w, 1 / h, 1 / zoom),
  );
  return windowAt(
    c.left + w / 2 + dx * w,
    c.top + h / 2 + dy * h,
    w * factor,
    h * factor,
  );
}

// Conservative heuristic for a moving, detailed screen with one small,
// persistent corner face. No recognition or face embeddings are needed.
export function locateFacecam({
  samples,
  aspect,
}: FacecamScan): FrameCrop | undefined {
  if (
    !(aspect >= 1.45 && aspect <= 2.6) ||
    samples.filter((s) => s.movement >= 0.12).length < 2 ||
    samples.filter((s) => s.detail >= 0.06).length < 3 ||
    samples.some((s) => s.faces.some((f) => f[2] > 0.18 || f[3] > 0.35))
  )
    return;
  const candidates = samples.map((s) =>
    s.faces.filter(
      ([x, y, w, h]) =>
        (x < 0.24 || x > 0.76) &&
        (y < 0.29 || y > 0.71) &&
        w >= 0.035 &&
        w <= 0.135 &&
        h >= 0.06 &&
        h <= 0.3,
    ),
  );
  const matches: FrameCrop[] = [];
  for (const seed of candidates.flat()) {
    const near = candidates
      .map((row) =>
        row.find(
          (f) =>
            Math.abs(f[0] - seed[0]) < 0.038 && Math.abs(f[1] - seed[1]) < 0.06,
        ),
      )
      .filter((f): f is Face => !!f);
    if (near.length < 3) continue;
    const median = (i: number) =>
      near.map((f) => f[i]).sort((a, b) => a - b)[Math.floor(near.length / 2)];
    const width = Math.min(
      0.32,
      Math.max(0.14, median(2) * 2.45, (median(3) * 2.05) / aspect),
    );
    const height = width * aspect * 0.75;
    const region = windowAt(
      median(0),
      median(1) + height * 0.06,
      width,
      height,
    );
    // The primary cover view already shows the centre of the landscape frame.
    // Leave it untouched if any part of the camera could appear there too.
    const margin = (1 - 9 / 16 / aspect) / 2;
    if (region.right > margin && region.left < 1 - margin) continue;
    if (
      matches.some(
        (c) =>
          Math.abs(c.left - region.left) > 0.12 ||
          Math.abs(c.top - region.top) > 0.18,
      )
    )
      return;
    matches.push(region);
  }
  return matches[0];
}

// Explicit gaming mode: a host can be anywhere along the frame edges.
// Reject moving subjects and tiled calls, without requiring a busy game scene.
export function locateSquadHost({
  aspect,
  samples,
}: FacecamScan): FrameCrop | undefined {
  if (!(aspect >= 1.45 && aspect <= 2.6)) return;
  const frames = samples.map(({ faces }) =>
    faces.filter(
      ([x, y, w, h]) =>
        x >= 0 &&
        x <= 1 &&
        y >= 0 &&
        y <= 1 &&
        w >= 0.035 &&
        w <= 0.26 &&
        h >= 0.05 &&
        h <= 0.45 &&
        (x < 0.31 || x > 0.69 || y < 0.25 || y > 0.75),
    ),
  );
  const stable: Face[] = [];
  const close = (a: Face, b: Face) =>
    Math.abs(a[0] - b[0]) < 0.042 &&
    Math.abs(a[1] - b[1]) < 0.066 &&
    Math.max(a[2], b[2]) <= 1.65 * Math.min(a[2], b[2]);
  for (const seed of frames.flat()) {
    if (stable.some((f) => close(f, seed))) continue;
    const track = frames.flatMap((row) =>
      row.filter((f) => close(f, seed)).slice(0, 1),
    );
    if (track.length < 3) continue;
    const median = (i: number) =>
      track.map((f) => f[i]).sort((a, b) => a - b)[
        Math.floor(track.length / 2)
      ];
    stable.push([median(0), median(1), median(2), median(3)]);
  }
  const size = (f: Face) => f[2] * f[3];
  const hosts = stable
    .filter((f) => {
      // Even if one of the thumbnails is missed, its neighbours reveal the row.
      const row = stable.filter(
        (g) =>
          Math.abs(g[1] - f[1]) < 0.048 &&
          g[2] >= f[2] * 0.55 &&
          g[2] <= f[2] * 1.8,
      );
      return row.length < 3;
    })
    .sort((a, b) => size(b) - size(a));
  const best = hosts[0];
  if (!best || (hosts[1] && size(best) < 1.5 * size(hosts[1]))) return;
  const [x, y, w, h] = best;
  const width = Math.min(0.38, Math.max(0.2, w * 2.65, (h * 2.1) / aspect));
  const height = width * aspect * 0.75;
  return windowAt(x, y + height * 0.1, width, height);
}

export function canSplitFacecam(doc: ProjectDocument) {
  return (
    doc.fit === "cover" &&
    !doc.pip?.length &&
    !doc.clips?.length &&
    !doc.transform &&
    !doc.camera &&
    (!doc.speed || doc.speed === 1) &&
    (doc.segments?.length ?? 0) <= 1
  );
}

// A camera whose timing was not edited separately follows ordinary trim
// gestures on the primary clip. Keep explicit PiP edits authoritative.
export function followFacecamTrim(
  doc: ProjectDocument,
  patch: Partial<ProjectDocument>,
) {
  const next = { ...doc, ...patch };
  if (
    !doc.pip ||
    "pip" in patch ||
    (next.start === doc.start && next.end === doc.end) ||
    next.uri !== doc.uri ||
    (next.speed && next.speed !== 1) ||
    clipDuration(next) !== next.end - next.start
  )
    return next;
  next.pip = doc.pip.map((p) =>
    p.facecam &&
    p.uri === doc.uri &&
    p.offset === 0 &&
    p.start === doc.start &&
    p.end === doc.end &&
    next.end <= (p.duration ?? next.duration)
      ? { ...p, start: next.start, end: next.end }
      : p,
  );
  return next;
}

export function splitFacecam(doc: ProjectDocument, scan: FacecamScan) {
  if (!canSplitFacecam(doc)) return doc;
  const facecam = locateFacecam(scan);
  if (!facecam) return doc;
  const { uri, start, end, duration } = doc;
  return projectSchema.parse({
    ...doc,
    pip: [
      {
        uri,
        start,
        end,
        duration,
        offset: 0,
        facecam,
        transform: {
          x: 0.5,
          y: 0.165,
          scale: 0.68,
          crop: 0,
          rotation: 0,
          frameCrop: {
            left: 0,
            right: 1,
            top: (1 - facecamHeight) / 2,
            bottom: (1 + facecamHeight) / 2,
          },
        },
      },
    ],
  });
}

// In a call, the large view is the subject. Ignore the bottom thumbnails
// and use the median centre so an isolated frame cannot shift the crop.
export function locateCallSpeaker({
  samples,
  aspect,
}: FacecamScan): FrameCrop | undefined {
  if (!(aspect >= 1.45 && aspect <= 2.6)) return;
  const faces = samples.flatMap(({ faces }) => {
    const candidates = faces
      .filter(
        ([x, y, w, h]) =>
          x > 0.18 && x < 0.82 && y > 0.08 && y < 0.8 && w >= 0.08 && h >= 0.14,
      )
      .sort((a, b) => b[2] * b[3] - a[2] * a[3]);
    if (
      candidates.length > 1 &&
      candidates[0][2] * candidates[0][3] <
        1.5 * candidates[1][2] * candidates[1][3]
    )
      return [];
    return candidates.slice(0, 1);
  });
  if (faces.length < 3) return;
  const median = (i: number) =>
    faces.map((f) => f[i]).sort((a, b) => a - b)[Math.floor(faces.length / 2)];
  const x = median(0),
    y = median(1);
  if (faces.filter((f) => Math.abs(f[0] - x) < 0.1).length < 3) return;
  return windowAt(x, y, Math.min(0.35, median(2)), Math.min(0.6, median(3)));
}
