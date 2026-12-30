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

export const issues = {
  range:
    "Server tidak mendukung pembacaan sebagian video. Gunakan tautan lain atau impor dari galeri.",
  format:
    "Isi tautan tidak dikenali sebagai video MP4. Pilih berkas MP4 langsung.",
  redirect: "Tautan dialihkan. Gunakan alamat HTTPS akhir video MP4.",
  denied:
    "Akses ditolak atau tautan kedaluwarsa. Gunakan tautan baru yang bisa dibuka tanpa login.",
  missing: "Video tidak ditemukan. Periksa alamat atau gunakan tautan baru.",
  timeout: "Server terlalu lama merespons. Coba lagi saat koneksi stabil.",
  http: "Server gagal menyediakan video. Periksa tautan dan coba lagi.",
};
type Result = keyof typeof issues | "ok";
type Metadata = {
  status: number;
  range?: string | null;
  length?: string | null;
  type?: string | null;
  encoding?: string | null;
};
export type NativeProbe = (
  uri: string,
) => Promise<Metadata & { bytes?: number[] }>;

function checkResponse({
  status,
  range,
  length,
  type,
  encoding,
}: Metadata): number | keyof typeof issues {
  if (status === 200 || status === 416) return "range";
  if (status >= 300 && status < 400) return "redirect";
  if (status === 401 || status === 403) return "denied";
  if (status === 404 || status === 410) return "missing";
  if (status === 408 || status === 504) return "timeout";
  if (status !== 206) return "http";
  const total = Number(/^bytes 0-11\/(\d+)$/i.exec(range?.trim() ?? "")?.[1]);
  if (
    !Number.isSafeInteger(total) ||
    total < 16 ||
    (length != null && length.trim() !== "12") ||
    (encoding && encoding.toLowerCase() !== "identity")
  )
    return "range";
  const mime = type?.split(";")[0].trim().toLowerCase();
  if (
    mime &&
    ![
      "video/mp4",
      "application/mp4",
      "application/octet-stream",
      "video/x-m4v",
    ].includes(mime)
  )
    return "format";
  return total;
}

type Transport = (
  uri: string,
  options: {
    headers: Record<string, string>;
    signal: AbortSignal;
    redirect: "manual";
  },
) => Promise<Pick<Response, "status" | "headers" | "body">>;

export async function probeMP4(
  uri: string,
  request: Transport,
  native?: NativeProbe,
): Promise<Result> {
  if (native) {
    const response = await native(uri);
    const total = checkResponse(response);
    if (typeof total !== "number") return total;
    if (response.bytes?.length !== 12) return "range";
    return hasVideoHeader(Uint8Array.from(response.bytes), total)
      ? "ok"
      : "format";
  }
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 10000);
  try {
    const response = await request(uri, {
      headers: { Range: "bytes=0-11", "Accept-Encoding": "identity" },
      redirect: "manual",
      signal: controller.signal,
    });
    const headers = response.headers;
    const total = checkResponse({
      status: response.status,
      range: headers.get("content-range"),
      length: headers.get("content-length"),
      encoding: headers.get("content-encoding"),
      type: headers.get("content-type"),
    });
    if (typeof total !== "number") return total;
    const reader = response.body?.getReader();
    if (!reader) return "range";
    const header = new Uint8Array(12);
    let offset = 0;
    try {
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        if (value.length > header.length - offset) return "range";
        header.set(value, offset);
        offset += value.length;
      }
    } finally {
      void reader.cancel().catch(() => {});
    }
    if (offset !== 12) return "range";
    return hasVideoHeader(header, total) ? "ok" : "format";
  } catch (error) {
    if (controller.signal.aborted) return "timeout";
    throw error;
  } finally {
    clearTimeout(timer);
    controller.abort();
  }
}
