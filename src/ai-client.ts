import type { LimitInfo } from "./ai-limit";
import { requireOptionalNativeModule } from "expo";
import { openCodeId, type Model } from "./ai-models";
export const api = requireOptionalNativeModule<{
  workspaceCatalog?: boolean;
  prepareSpeechModel?: (id: string, download: boolean) => Promise<string>;
  modelProgress?: () => number;
  stopModel?: () => void;
  localWav?: (uri: string, start: number, end: number) => Promise<string>;
  statuses: () => Promise<Record<string, string>>;
  customStatus: (id: string) => Promise<string>;
  models: (id: string, job: string) => Promise<LimitInfo & { models: Model[] }>;
  analyzeMoments?: (
    spec: string,
  ) => Promise<LimitInfo & { rows?: unknown; byok?: boolean }>;
  transcribe?: (
    spec: string,
  ) => Promise<LimitInfo & { rows?: unknown; timing?: "word" | "segment" }>;
  cancelSpeech: (id: string) => Promise<boolean>;
}>("AiCredentials");
export async function accountModels(provider: string, task: string) {
  if (
    !api ||
    (!api.workspaceCatalog &&
      (provider === "openrouter" || provider === openCodeId))
  )
    return { status: "update", models: [] };
  return api.models(provider, task);
}
export const errors: Record<string, string> = {
  update: "Perbarui APK untuk membaca daftar model workspace.",
  invalid: "Permintaan ditolak. Periksa kunci, model dan format audio.",
  denied: "Izin akses model ditolak.",
  credit: "Penyedia meminta kredit (402). Periksa paket dan kuota akun.",
  priceChanged:
    "Tarif nol tidak lagi terkonfirmasi. Pilih ulang model sebelum melanjutkan.",
  limited: "Batas permintaan tercapai. Coba lagi nanti.",
  locked: "Tambahkan kembali kunci di Pengaturan.",
  timeout:
    "Waktu tunggu habis. Periksa penggunaan di akun sebelum mencoba lagi.",
  network: "Koneksi terputus. Periksa jaringan dan penggunaan akun.",
  redirect: "Pengalihan alamat diblokir.",
  unavailable: "Penyedia sedang bermasalah.",
  failed: "Permintaan AI gagal tanpa rincian dari penyedia. Coba model lain.",
  response: "Jawaban penyedia tidak dapat dibaca. Coba model lain.",
  speechTruncated: "Jawaban transkripsi terpotong karena batas keluaran model.",
  speechProvider: "Penyedia gagal memproses audio. Coba lagi nanti.",
  speechEmpty: "Model tidak mengembalikan teks transkripsi yang lengkap.",
  speechFormat: "Struktur segmen atau teks transkrip tidak dapat dibaca.",
  speechNoTiming:
    "Jawaban tidak memuat daftar segmen dengan waktu. Pilih model transkripsi bertiming.",
  speechUnit: "Waktu segmen tidak tersedia atau satuannya tidak jelas.",
  speechRange: "Waktu segmen terbalik atau di luar durasi bagian audio.",
  speechOverlap: "Waktu antarsegmen tumpang tindih atau urutannya salah.",
  speechTimeline: "Waktu segmen tidak cocok dengan linimasa proyek.",
  momentJson: "Format jawaban AI tidak dapat dibaca sebagai daftar momen.",
  momentFields:
    "Isi rekomendasi tidak lengkap atau skor dan nomor baris tidak valid.",
  momentIds: "AI memilih nomor baris atau rentang waktu di luar caption.",
  truncated:
    "Jawaban terpotong karena batas keluaran model. Coba Sorotan atau kurangi jumlah klip.",
  refused: "Model menolak permintaan ini.",
  noFree:
    "Tidak ada model gratis siap pakai di katalog yang dipilih. Tunggu atau ganti penyedia.",
  decode: "Audio MP4 tidak dapat dibaca.",
  busy: "Transkripsi lain masih berlangsung.",
  silent: "Tidak ada ucapan bertiming. Periksa trek suara dan rentang video.",
  large: "Transkrip terlalu besar untuk disimpan. Pangkas rentang video.",
  missing:
    "Model tidak lagi mendukung transkripsi bertiming. Pilih model lain.",
};
