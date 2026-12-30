import { z } from "zod";

export const vodReference = z
  .object({
    provider: z.literal("youtube"),
    providerVideoId: z.string().regex(/^[a-zA-Z0-9_-]{11}$/),
    canonicalUrl: z.string(),
  })
  .refine(
    (r) =>
      r.canonicalUrl === "https://www.youtube.com/watch?v=" + r.providerVideoId,
  );
export type VODReference = z.infer<typeof vodReference>;
export type ClipRange = { startMs: number; endMs: number };
export type LocalSelection = { ref: VODReference; ranges: ClipRange[] };
export type VODMetadata = {
  title: string;
  channelName?: string;
  thumbnailUrl?: string;
  durationMs?: number;
};
export type AuthorizedMediaCapability = {
  provider: VODReference["provider"];
  canRetrieveSelectedRanges: boolean;
  maxRangeDurationMs?: number;
  expiresAt?: string;
  authorizationReference?: string;
};
export type PreparedMediaAsset = {
  uri: string;
  expiresAt: string;
  cleanupId: string;
  trimStartMs: number;
  trimEndMs: number;
};
export interface VODSourceProvider {
  resolve(url: string): Promise<VODReference>;
  getMetadata(ref: VODReference, signal: AbortSignal): Promise<VODMetadata>;
  getMediaCapability(ref: VODReference): Promise<AuthorizedMediaCapability>;
  prepareSelectedRange(
    ref: VODReference,
    range: ClipRange,
    jobId: string,
  ): Promise<PreparedMediaAsset>;
}
export const vodErrors = {
  url: "Gunakan tautan video YouTube HTTPS, misalnya youtube.com/watch?v=… atau youtu.be/…",
  metadata: "Metadata belum tersedia. Periksa koneksi atau coba lagi.",
  unavailable:
    "Video tidak tersedia atau aksesnya dibatasi. Periksa privasi dan batasan video.",
  limited: "Batas permintaan tercapai. Coba lagi nanti.",
  disabled:
    "Pengambilan video dari YouTube belum diaktifkan. Tautan publik tidak otomatis memberi izin menyalin video.",
  expired: "Izin penyedia sudah kedaluwarsa.",
  range:
    "Periksa waktu mulai dan akhir. Rentang harus berurutan, tidak bertumpuk dan berada dalam durasi video.",
  length: "Durasi melebihi batas penyedia.",
};
export class VodError extends Error {
  constructor(publicCode: keyof typeof vodErrors) {
    super(vodErrors[publicCode]);
  }
}
export function resolveYouTube(input: string): VODReference {
  const raw = input.trim();
  if (
    raw.length > 2048 ||
    !/^https:\/\/(?:youtu\.be|(?:(?:www|m|music)\.)?youtube\.com)\//i.test(
      raw,
    ) ||
    /[\\\s]/.test(raw)
  )
    throw new VodError("url");
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    throw new VodError("url");
  }
  const path = url.pathname.replace(/\/$/, "");
  const ids = url.searchParams.getAll("v");
  const short = url.hostname === "youtu.be";
  const watch = !short && path === "/watch";
  const id = watch
    ? ids[0]
    : path.match(
        short ? /^\/([^/]+)$/ : /^\/(?:shorts|embed|live)\/([^/]+)$/,
      )?.[1];
  if (ids.length !== (watch ? 1 : 0) || !id || !/^[a-zA-Z0-9_-]{11}$/.test(id))
    throw new VodError("url");
  return {
    provider: "youtube",
    providerVideoId: id,
    canonicalUrl: "https://www.youtube.com/watch?v=" + id,
  };
}
export function parseTimestamp(input: string) {
  const m = /^(?:(\d{1,4}):)?(\d{1,2}):([0-5]\d)(?:[.,](\d{1,3}))?$/.exec(
    input.trim(),
  );
  if (!m || (m[1] !== undefined && Number(m[2]) > 59))
    throw new VodError("range");
  return (
    ((Number(m[1] ?? 0) * 60 + Number(m[2])) * 60 + Number(m[3])) * 1000 +
    Number((m[4] ?? "").padEnd(3, "0"))
  );
}
export function validateRanges(
  ranges: ClipRange[],
  durationMs?: number,
  maxMs?: number,
) {
  if (!ranges.length || ranges.length > 64) throw new VodError("range");
  let previous = 0;
  for (const { startMs, endMs } of ranges) {
    if (
      !Number.isSafeInteger(startMs) ||
      !Number.isSafeInteger(endMs) ||
      startMs < previous ||
      endMs <= startMs ||
      (durationMs !== undefined && endMs > durationMs)
    )
      throw new VodError("range");
    if (maxMs !== undefined && endMs - startMs > maxMs)
      throw new VodError("length");
    previous = endMs;
  }
  return ranges;
}
export function localTrim({ ref, ranges }: LocalSelection, duration: number) {
  const segments = validateRanges(ranges, duration).map(
    ({ startMs: start, endMs: end }) => ({ start, end }),
  );
  return {
    vod: vodReference.parse(ref),
    start: segments[0].start,
    end: segments[segments.length - 1].end,
    segments,
  };
}
export function checkCapability(
  ref: VODReference,
  cap: AuthorizedMediaCapability,
  ranges: ClipRange[],
  duration?: number,
) {
  validateRanges(ranges, duration);
  if (
    cap.provider !== ref.provider ||
    !cap.canRetrieveSelectedRanges ||
    !cap.authorizationReference?.trim()
  )
    throw new VodError("disabled");
  if (!cap.expiresAt || !(Date.parse(cap.expiresAt) > Date.now()))
    throw new VodError("expired");
  validateRanges(ranges, duration, cap.maxRangeDurationMs);
}

type Transport = (
  url: string,
  options: { signal: AbortSignal; redirect: "error"; credentials: "omit" },
) => Promise<{ status: number; json(): Promise<unknown> }>;
const metadata = z.object({
  title: z.string().trim().min(1).max(512),
  author_name: z.string().max(256).optional(),
  thumbnail_url: z.string().optional(),
});
export function youtubeProvider(request: Transport): VODSourceProvider {
  return {
    async resolve(url) {
      return resolveYouTube(url);
    },
    async getMetadata(ref, signal) {
      const url =
        "https://www.youtube.com/oembed?format=json&url=" +
        encodeURIComponent(vodReference.parse(ref).canonicalUrl);
      const response = await request(url, {
        signal,
        redirect: "error",
        credentials: "omit",
      });
      if (response.status === 429) throw new VodError("limited");
      if ([401, 403, 404, 410].includes(response.status))
        throw new VodError("unavailable");
      if (response.status !== 200) throw new VodError("metadata");
      const data = metadata.safeParse(await response.json());
      if (!data.success) throw new VodError("metadata");
      const {
        title,
        author_name: channelName,
        thumbnail_url: thumb,
      } = data.data;
      const thumbnailUrl =
        thumb?.startsWith(
          "https://i.ytimg.com/vi/" + ref.providerVideoId + "/",
        ) &&
        /\/[a-zA-Z0-9_-]+\.jpg$/.test(thumb) &&
        !thumb.includes("..")
          ? thumb
          : undefined;
      return { title, channelName, thumbnailUrl };
    },
    // No approved server-side grant exists in this build.
    async getMediaCapability() {
      return { provider: "youtube", canRetrieveSelectedRanges: false };
    },
    async prepareSelectedRange() {
      throw new VodError("disabled");
    },
  };
}
