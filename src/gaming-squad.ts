import { projectSchema, type FrameCrop, type ProjectDocument } from "./clip.ts";
import { facecamHeight } from "./facecam.ts";
import { band } from "./smart-layout.ts";
import { centered } from "./video-layers.ts";

// Fractions of the portrait canvas. Both camera windows sample the
// landscape recording, so the participants never need separate files.
export const discordHeight = 0.06;
export const hostHeight = 0.46;

export function gamingHostTransform() {
  return {
    ...centered,
    y: hostHeight / 2,
    scale: hostHeight / facecamHeight,
    frameCrop: band(facecamHeight),
  };
}

export function gameplayTransform(withDiscord: boolean) {
  const height = 1 - hostHeight - (withDiscord ? discordHeight : 0);
  return { ...centered, y: 1 - height / 2, frameCrop: band(height) };
}
export function discordCrop(position = 1, width = 1) {
  const height = width * discordHeight * (16 / 9) ** 2;
  const top = position * (1 - height);
  return { left: 1 - width, right: 1, top, bottom: top + height };
}

// Source regions for the 16:9 Gaming Squad preset, independent of canvas position.
export const discordTopRight = discordCrop(0, 2 / 3);
export const hostBottomRight = {
  left: 0.8,
  top: 1 - (0.2 * 4) / 3,
  right: 1,
  bottom: 1,
};

export function canUseSquad(doc: ProjectDocument) {
  const cameras = doc.pip ?? [];
  return (
    !doc.clips?.length &&
    (!doc.segments?.length ||
      (doc.segments.length === 1 &&
        doc.segments[0].start === doc.start &&
        doc.segments[0].end === doc.end)) &&
    !doc.camera &&
    (!doc.speed || doc.speed === 1) &&
    cameras.length <= 1 &&
    cameras.every(
      (p) =>
        p.facecam &&
        !p.discord &&
        p.uri === doc.uri &&
        p.start === doc.start &&
        p.end === doc.end &&
        p.offset === 0,
    )
  );
}

export function gamingSquad(
  doc: ProjectDocument,
  detected?: FrameCrop,
): ProjectDocument {
  if (!canUseSquad(doc)) return doc;
  const { uri, start, end, duration } = doc;
  const source = { uri, start, end, duration, offset: 0 };
  const host = doc.pip?.[0];
  const area = host?.facecam;
  // A detected Discord participant must never become the main camera.
  // Widen tight lower-right detections to include the host's shoulders.
  const useCorner =
    !area ||
    (area.top < discordTopRight.bottom && area.right > discordTopRight.left) ||
    (area.left >= hostBottomRight.left && area.top >= hostBottomRight.top);
  return projectSchema.parse({
    ...doc,
    fit: "cover",
    transform: gameplayTransform(true),
    pip: [
      {
        ...source,
        ...host,
        facecam: detected ?? (useCorner ? hostBottomRight : area),
        transform: gamingHostTransform(),
      },
      {
        ...source,
        discord: true,
        facecam:
          detected &&
          detected.top < discordTopRight.bottom &&
          detected.right > discordTopRight.left
            ? discordCrop(1, 2 / 3)
            : discordTopRight,
        transform: {
          ...centered,
          y: hostHeight + discordHeight / 2,
          frameCrop: band(discordHeight),
        },
      },
    ],
  });
}

// A call already contains the large speaker. Keep the primary video as the
// only audio source and reuse just its participant strip as a muted overlay.
export const callRow = { ...discordCrop(1, 2 / 3), left: 1 / 6, right: 5 / 6 };
export function canUseCall(doc: ProjectDocument) {
  const cameras = doc.pip ?? [];
  return (
    canUseSquad({ ...doc, pip: undefined }) &&
    cameras.every(
      (p) =>
        p.facecam &&
        p.uri === doc.uri &&
        p.offset === 0 &&
        p.start === doc.start &&
        p.end === doc.end,
    ) &&
    (cameras.length < 2 || cameras.filter((p) => p.discord).length === 1)
  );
}
export function speakerCall(
  doc: ProjectDocument,
  detected?: FrameCrop,
): ProjectDocument {
  if (!canUseCall(doc)) return doc;
  const { uri, start, end, duration } = doc;
  const visible = 1 - discordHeight;
  const scale = visible / callRow.top;
  const center = detected ? (detected.left + detected.right) / 2 : 0.5;
  const limit = (scale - 1) / 2;
  const offset = Math.max(
    -limit,
    Math.min(limit, (0.5 - center) * (16 / 9) ** 2 * scale),
  );
  return projectSchema.parse({
    ...doc,
    fit: "cover",
    transform: {
      ...centered,
      scale,
      x: 0.5 + offset,
      y: scale / 2,
      frameCrop: { left: 0, right: 1, top: 0, bottom: callRow.top },
    },
    pip: [
      {
        uri,
        start,
        end,
        duration,
        offset: 0,
        discord: true,
        facecam: callRow,
        transform: {
          ...centered,
          y: 1 - discordHeight / 2,
          frameCrop: band(discordHeight),
        },
      },
    ],
  });
}
