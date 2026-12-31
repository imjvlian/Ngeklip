import { requireOptionalNativeModule } from "expo";
import { initialStyle, localSource, type ProjectDocument } from "./clip";
import { canSplitFacecam, splitFacecam, type FacecamScan } from "./facecam";
import { localTrim, type LocalSelection } from "./vod";

const native = requireOptionalNativeModule<{
  scanFacecam?: (
    key: string,
    start: number,
    end: number,
  ) => Promise<FacecamScan | null>;
}>("NativeVideo");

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
    const doc = splitFacecam(
      { ...initialStyle, ...video, ...trim, duration },
      scan,
    );
    return doc.pip?.length ? doc : undefined;
  } catch {
    return;
  }
}
