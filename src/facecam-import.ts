import { gamingSquad } from "./gaming-squad";
import { requireOptionalNativeModule } from "expo";
import { initialStyle, localSource, type ProjectDocument } from "./clip";
import {
  canSplitFacecam,
  locateSquadHost,
  splitFacecam,
  type FacecamScan,
} from "./facecam";
import { localTrim, type LocalSelection } from "./vod";

const native = requireOptionalNativeModule<{
  scanFacecam?: (
    key: string,
    start: number,
    end: number,
  ) => Promise<FacecamScan | null>;
}>("NativeVideo");

export async function scanSquadHost(uri: string, start: number, end: number) {
  if (!native?.scanFacecam || !localSource.safeParse(uri).success) return;
  try {
    const scan = await native.scanFacecam(uri, start, end);
    return scan ? locateSquadHost(scan) : undefined;
  } catch {
    return;
  }
}

// Local copies only. Detection is optional and never blocks an ordinary
// import on older APKs, unsupported codecs or a rejected detector task.
export async function detectFacecam(doc: ProjectDocument) {
  if (
    !native?.scanFacecam ||
    !localSource.safeParse(doc.uri).success ||
    !canSplitFacecam(doc)
  )
    return doc;
  try {
    const scan = await native.scanFacecam(doc.uri, doc.start, doc.end);
    return scan ? splitFacecam(doc, scan) : doc;
  } catch {
    return doc;
  }
}

export async function galleryFacecam(
  video: { uri: string; fileName: string },
  selection?: LocalSelection,
  autoSquad = false,
) {
  if (!native?.scanFacecam || (selection && selection.ranges.length !== 1))
    return;
  const range = selection?.ranges[0];
  try {
    const scan = await native.scanFacecam(
      video.uri,
      range?.startMs ?? 0,
      range?.endMs ?? 0,
    );
    if (!scan) return;
    const duration = scan.duration;
    const trim = selection
      ? localTrim(selection, duration)
      : { start: 0, end: duration };
    if (autoSquad)
      return gamingSquad(
        { ...initialStyle, ...video, ...trim, duration },
        locateSquadHost(scan),
      );
    const doc = splitFacecam(
      { ...initialStyle, ...video, ...trim, duration },
      scan,
    );
    return doc.pip?.length ? doc : undefined;
  } catch {
    return;
  }
}
