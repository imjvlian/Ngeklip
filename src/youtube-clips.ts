import { initialStyle, localSource, projectSchema } from "./clip.ts";
import { validateRanges, vodReference, type LocalSelection } from "./vod.ts";

export const clipErrors = {
  metadata:
    "YouTube tidak memberikan metadata video. Periksa akses publik dan koneksi.",
  rate: "YouTube membatasi permintaan (429). Tunggu sebelum mencoba lagi.",
  ytExecutable:
    "YT01 · Android tidak menyediakan program bawaan. Pasang ulang pembaruan APK lengkap.",
  ytScript:
    "YT02 · Gagal menyiapkan yt-dlp dari APK. Periksa ruang penyimpanan.",
  ytArchive: "YT03 · Paket pustaka YouTube tidak ditemukan dalam APK.",
  ytInstall:
    "YT04 · Pemulihan pustaka YouTube gagal. Periksa ruang penyimpanan.",
  ytRetry: "YT05 · Modul YouTube tetap gagal dimulai setelah pemulihan.",
  ytLink: "YT06 · Android tidak bisa memuat dependensi modul YouTube.",
  runtime: "YT07 · Modul YouTube gagal saat dijalankan di perangkat ini.",
  bridge: "Android gagal mengirim hasil pembacaan caption ke aplikasi.",
  payload: "Data caption dari Android tidak dapat dibaca.",
  disabled: "Perbarui aplikasi Android untuk menggunakan yt-dlp.",
  limited: "Pilih maksimal 13 rentang, masing-masing hingga 5 menit.",
  invalid: "Periksa ID dan waktu klip.",
  login: "YouTube meminta login. Pengambilan tanpa akun tidak tersedia.",
  denied: "YouTube menolak akses media (403). Coba MP4 galeri.",
  restricted:
    "Akses YouTube dibatasi atau memerlukan login. Gunakan MP4 yang kamu miliki.",
  duration: "Durasi hasil berbeda dari rentang pilihan. Periksa waktu akhir.",
  format: "Tidak tersedia MP4 yang sesuai untuk rentang ini.",
  network: "Koneksi terputus. Periksa jaringan.",
  timeout: "Waktu pengambilan habis. Coba rentang lebih pendek.",
  storage: "Proyek gagal disimpan. Periksa ruang penyimpanan lalu coba lagi.",
  space: "Ruang penyimpanan tidak mencukupi.",
  busy: "Pengambilan lain masih berjalan.",
  ffmpeg: "FFmpeg gagal memotong media ini.",
  cancelled: "Pengambilan dibatalkan.",
  failed: "yt-dlp gagal mengambil video. Coba lagi atau gunakan MP4 galeri.",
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
