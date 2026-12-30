export function hasVideoHeader(header: Uint8Array, size: number) {
  if (header.length < 12 || !Number.isSafeInteger(size) || size < 16)
    return false;
  const length = new DataView(
    header.buffer,
    header.byteOffset,
    header.byteLength,
  ).getUint32(0);
  return (
    String.fromCharCode(...header.subarray(4, 8)) === "ftyp" &&
    (length === 1 ? size >= 24 : length >= 16 && length <= size)
  );
}

type Track = {
  size: { width: number; height: number };
  frameRate: number | null;
  isSupported?: boolean;
  mimeType: string | null;
};

export function inspectTracks(tracks: readonly Track[]) {
  const track = tracks.find((t) => t.isSupported !== false);
  if (!track)
    return {
      error: tracks.length
        ? "Codec video tidak didukung perangkat ini. Coba MP4 H.264."
        : "Berkas tidak memiliki trek video yang bisa dibaca.",
    };
  const { width, height } = track.size;
  const fps = track.frameRate;
  const details = [
    width > 0 && height > 0 ? width + " × " + height : null,
    fps && Number.isFinite(fps) && fps > 0
      ? Number(fps.toFixed(2)) + " fps"
      : null,
    track.mimeType === "video/avc"
      ? "H.264"
      : track.mimeType === "video/hevc"
        ? "H.265"
        : track.mimeType?.replace(/^video\//, ""),
  ].filter(Boolean);
  return { details };
}
