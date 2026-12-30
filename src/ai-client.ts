import { requireOptionalNativeModule } from "expo";
import type { Model } from "./ai-models";
export const api = requireOptionalNativeModule<{
  publicOpenCodeCatalog?: boolean;
  statuses: () => Promise<Record<string, string>>;
  customStatus: (id: string) => Promise<string>;
  models: (
    id: string,
    job: string,
  ) => Promise<{ status: string; models: Model[] }>;
  analyzeMoments?: (
    spec: string,
  ) => Promise<{ status: string; rows?: unknown }>;
  transcribe?: (
    spec: string,
  ) => Promise<{ status: string; rows?: unknown; timing?: "word" | "segment" }>;
  cancelSpeech: (id: string) => Promise<boolean>;
}>("AiCredentials");
export const errors: Record<string, string> = {
  invalid: "Permintaan ditolak. Periksa kunci, model dan format audio.",
  denied: "Izin akses model ditolak.",
  credit: "Saldo penyedia tidak cukup.",
  limited: "Batas permintaan tercapai. Coba lagi nanti.",
  locked: "Tambahkan kembali kunci di Pengaturan.",
  timeout:
    "Waktu tunggu habis. Periksa penggunaan di akun sebelum mencoba lagi.",
  network: "Koneksi terputus. Periksa jaringan dan penggunaan akun.",
  redirect: "Pengalihan alamat diblokir.",
  unavailable: "Penyedia sedang bermasalah.",
  response: "Teks atau penanda waktu tidak valid. Coba model lain.",
  decode: "Audio MP4 tidak dapat dibaca.",
  busy: "Transkripsi lain masih berlangsung.",
  silent: "Tidak ada ucapan bertiming. Periksa trek suara dan rentang video.",
  large: "Transkrip terlalu besar untuk disimpan. Pangkas rentang video.",
  missing:
    "Model tidak lagi mendukung transkripsi bertiming. Pilih model lain.",
};
