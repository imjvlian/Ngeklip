import { initialStyle, localSource, projectSchema } from "./clip.ts";
import { validateRanges, vodReference, type LocalSelection } from "./vod.ts";

export const clipErrors = {
  metadata:
    "Informasi video tidak tersedia. Periksa koneksi dan pastikan video dapat diakses publik.",
  rate: "YouTube membatasi permintaan. Tunggu sebelum mencoba lagi.",
  ytExecutable:
    "YouTube tidak dapat dibuka di perangkat ini. Perbarui Ngeklip.",
  ytScript: "YouTube belum siap. Periksa ruang penyimpanan lalu coba lagi.",
  ytArchive: "Fitur YouTube tidak tersedia. Perbarui Ngeklip.",
  ytInstall:
    "YouTube belum bisa digunakan. Kosongkan ruang penyimpanan lalu coba lagi.",
  ytRetry: "YouTube belum siap. Tutup dan buka kembali Ngeklip.",
  ytLink:
    "Perangkat ini tidak dapat membuka YouTube dari Ngeklip. Gunakan video dari galeri.",
  runtime:
    "YouTube berhenti merespons. Coba lagi atau gunakan video dari galeri.",
  bridge: "Teks YouTube gagal dimuat. Coba lagi.",
  payload: "Teks YouTube tidak dapat dibaca. Coba bahasa lain.",
  disabled: "Perbarui Ngeklip untuk mengambil klip dari YouTube.",
  limited: "Pilih maksimal 13 rentang, masing-masing hingga 5 menit.",
  invalid: "Periksa ID dan waktu klip.",
  login: "YouTube meminta login. Pengambilan tanpa akun tidak tersedia.",
  denied: "YouTube menolak akses ke video ini. Pilih video dari galeri.",
  restricted:
    "Akses YouTube dibatasi atau memerlukan login. Gunakan MP4 yang kamu miliki.",
  duration: "Durasi hasil berbeda dari rentang pilihan. Periksa waktu akhir.",
  format: "Tidak tersedia MP4 yang sesuai untuk rentang ini.",
  network: "Koneksi terputus. Periksa jaringan.",
  timeout: "Waktu pengambilan habis. Coba rentang lebih pendek.",
  storage: "Proyek gagal disimpan. Periksa ruang penyimpanan lalu coba lagi.",
  space: "Ruang penyimpanan tidak mencukupi.",
  busy: "Pengambilan lain masih berjalan.",
  ffmpeg: "Video gagal dipotong. Coba rentang lain.",
  cancelled: "Pengambilan dibatalkan.",
  failed: "Video gagal diambil. Coba lagi atau pilih video dari galeri.",
};
export type Result = { status: string; uri?: string; duration?: number };
export function checkSelection({ ref, ranges }: LocalSelection) {
  vodReference.parse(ref);
  validateRanges(ranges);
  if (ranges.length > 13 || ranges.some((r) => r.endMs - r.startMs > 300000))
    throw new Error(clipErrors.limited);
}
export async function downloadClips(
  selection: LocalSelection,
  title: string,
  get: (index: number) => Promise<Result>,
  remove: (uri: string) => void,
  stopped: () => boolean,
) {
  checkSelection(selection);
  const media: {
    uri: string;
    start: number;
    end: number;
    duration: number;
    fit: "cover";
  }[] = [];
  const paths = new Set<string>();
  try {
    for (const [i, r] of selection.ranges.entries()) {
      if (stopped()) throw new Error(clipErrors.cancelled);
      const result = await get(i);
      if (result.status !== "ok")
        throw new Error(
          Object.hasOwn(clipErrors, result.status)
            ? clipErrors[result.status as keyof typeof clipErrors]
            : clipErrors.failed,
        );
      const uri = localSource.parse(result.uri);
      if (!/^local:yt-[a-f0-9-]{36}\.mp4$/.test(uri) || paths.has(uri))
        throw new Error(clipErrors.failed);
      paths.add(uri);
      if (stopped()) throw new Error(clipErrors.cancelled);
      const duration = result.duration;
      const wanted = r.endMs - r.startMs;
      if (
        !duration ||
        !Number.isSafeInteger(duration) ||
        Math.abs(duration - wanted) > 250
      )
        throw new Error(clipErrors.duration);
      media.push({
        uri,
        start: 0,
        end: Math.min(duration, wanted),
        duration,
        fit: "cover",
      });
    }
    const [first, ...clips] = media;
    return projectSchema.parse({
      ...initialStyle,
      ...first,
      clips,
      vod: selection.ref,
      fileName: title.slice(0, 255),
    });
  } catch (e) {
    for (const uri of paths) remove(uri);
    throw e;
  }
}
