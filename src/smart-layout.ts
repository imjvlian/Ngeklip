import {
  centered,
  primaryDuration,
  type Montage,
  type Pip,
  type Transform,
} from "./video-layers.ts";
import { facecamHeight } from "./facecam.ts";

export const layoutNames = {
  gaming: "Gaming",
  podcast: "Podcast",
  reaction: "Reaction",
} as const;
export type Layout = keyof typeof layoutNames;

export function band(height: number) {
  return { left: 0, right: 1, top: (1 - height) / 2, bottom: (1 + height) / 2 };
}

// Estimate occupied areas at the start pose. Captions have priority, then
// other visible overlays. The editor still lets the user override the choice.
function chooseSide(
  doc: Montage,
  index: number,
  layout: Layout,
  reverse: boolean,
) {
  const overlay = doc.pip![index];
  const until = overlay.offset + overlay.end - overlay.start;
  const areas: { x: number; y: number; weight: number }[] = [];
  const text = doc.layers ?? [doc];
  for (const t of [
    ...text.filter((t) => t.caption.trim()),
    ...(doc.subtitles ? [doc.subtitles.style] : []),
  ]) {
    areas.push({
      x: t.x ?? 0.5,
      y:
        t.y ??
        (t.position === "Atas" ? 0.15 : t.position === "Bawah" ? 0.85 : 0.5),
      weight: 3,
    });
  }
  doc.images?.forEach((image) => {
    if (image.end > overlay.offset && image.start < until)
      areas.push({ ...image, weight: 1 });
  });
  doc.pip?.forEach((p, i) => {
    if (
      i !== index &&
      p.offset < until &&
      p.offset + p.end - p.start > overlay.offset
    )
      areas.push({ ...p.transform, weight: 2 });
  });
  const options =
    layout === "reaction"
      ? [
          [0.23, 0.72],
          [0.77, 0.72],
          [0.23, 0.18],
          [0.77, 0.18],
        ]
      : layout === "podcast"
        ? [
            [0.5, 0.25],
            [0.5, 0.75],
          ]
        : [
            [0.5, 0.16],
            [0.5, 0.84],
          ];
  const cost = ([x, y]: number[]) =>
    areas.reduce((sum, a) => {
      const dx = Math.abs(a.x - x),
        dy = Math.abs(a.y - y);
      return sum + (dx < 0.5 && dy < 0.26 ? a.weight * (1 - dy) * (1 - dx) : 0);
    }, 0);
  const [x, y] = options.sort((a, b) => cost(a) - cost(b))[0];
  if (!reverse) return { x, y };
  return layout === "reaction" ? { x: 1 - x, y } : { x, y: 1 - y };
}

// Each layout is a single undoable edit. Retain the original streams,
// source crops, timing, grades, animations and all other PiP tracks.
export function smartLayout(
  doc: Montage,
  index: number,
  layout: Layout,
  reverse = false,
): Partial<Montage> | undefined {
  const p = doc.pip?.[index];
  if (!p) return;
  let placement: Transform;
  const cam = !!p.facecam;
  let mask: Pip["mask"] = "none";
  let maskSize = 1;
  const main: Transform = { ...centered };
  const side = chooseSide(doc, index, layout, reverse);
  if (layout === "gaming") {
    placement = {
      ...centered,
      ...side,
      scale: 0.68,
      frameCrop: band(facecamHeight),
    };
  } else if (layout === "reaction") {
    mask = "circle";
    maskSize = cam ? 0.74 : 1;
    placement = {
      ...centered,
      ...side,
      scale: 0.38 / maskSize,
    };
  } else {
    // Use one half each. A 4:3 facecam needs a little extra scale to fill
    // a 9:8 slot without showing the letterbox.
    const scale = cam ? 0.5 / facecamHeight : 1;
    placement = {
      ...centered,
      ...side,
      scale,
      frameCrop: band(0.5 / scale),
    };
    // Never leave empty space before or after a shorter overlay.
    if (p.offset === 0 && p.end - p.start >= primaryDuration(doc)) {
      main.y = 1 - placement.y;
      main.frameCrop = band(0.5);
    }
  }
  return {
    fit: doc.camera?.mode === "speaker" ? doc.fit : "cover",
    transform: main,
    pip: doc.pip!.map((layer, i) =>
      i === index
        ? { ...layer, mask, maskSize, blend: "normal", transform: placement }
        : layer,
    ),
  };
}
