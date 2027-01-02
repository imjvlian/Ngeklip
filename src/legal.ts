export const supportEmail = "devbyjvlian@gmail.com";
export const legalVersion = "2027-01-02.1";
export const legalTitles = {
  privacy: "Kebijakan Privasi",
  terms: "Syarat Penggunaan",
};
export type LegalKind = keyof typeof legalTitles;

export function registrationConsent(privacy: boolean, terms: boolean) {
  if (!privacy || !terms) return null;
  return {
    privacy: legalVersion,
    terms: legalVersion,
    accepted_privacy: true,
    accepted_terms: true,
  };
}

export const legalContent: Record<LegalKind, [string, string][]> = {
  privacy: [
    [
      "Tentang kebijakan ini",
      "Ngeklip dikelola oleh devbyjvlian. Kebijakan ini menjelaskan data yang kami gunakan saat kamu membuat akun, mengedit video dan memakai layanan daring. Kamu bisa menggunakan editor sebagai tamu.",
    ],
    [
      "Akun dan profil",
      "Supabase menangani autentikasi dengan email dan kata sandi. Untuk membuat profil, kami menyimpan ID akun, nama tampilan, nama pengguna, serta bio dan kategori jika diisi. Kami juga mencatat versi kedua dokumen dan waktu persetujuan. Profil dapat diakses dari perangkat yang kamu gunakan untuk masuk. Pemeriksaan nama pengguna hanya memberi tahu apakah nama tersedia.",
    ],
    [
      "Proyek dan perangkat",
      "Proyek, media kerja, salinan pratinjau, profil tamu dan preferensi tersimpan di perangkat. Aplikasi mengakses media yang kamu pilih dan menggunakan mikrofon ketika kamu merekam suara. Ekspor menulis video ke galeri. Periksa izin aplikasi di pengaturan Android. Orang lain yang menggunakan HP yang sama bisa mengakses proyek lokal.",
    ],
    [
      "Pemrosesan dan layanan AI",
      "Transkripsi lokal memproses audio di HP. Untuk fitur daring, penyedia yang kamu pilih dapat menerima audio, teks, waktu atau data putar ulang sesuai fitur dan konfirmasi di layar. Penyedia perantara dapat meneruskan permintaan ke penyedia model. Saat kamu menyimpan kunci API di akun, salinannya disimpan dalam bentuk terenkripsi. Hapus kunci dari pengaturan dan cabut akses di penyedia jika diperlukan.",
    ],
    [
      "Koneksi eksternal",
      "Saat kamu membuka tautan, memutar sematan atau mengunduh aset, layanan sumber, penyedia model dan CDN seperti AWS dapat menerima alamat IP serta informasi teknis permintaan. Layanan ini dapat memproses data di luar negara tempat kamu tinggal sesuai kebijakan masing-masing.",
    ],
    [
      "Pilihan tambahan",
      "Statistik penggunaan dan laporan kegagalan bersifat opsional. Jika diaktifkan, hitungan dikirim ke AWS di Sydney tanpa isi proyek. Total harian dijadwalkan dihapus setelah 30 hari. Kamu dapat mematikan keduanya di Pengaturan. Jika kamu mengaktifkan notifikasi promosi, pengiriman menggunakan token perangkat. Saat fitur iklan tersedia, Unity LevelPlay dan jaringan iklan dapat memproses informasi perangkat serta interaksi iklan. Pembelian melalui Google Play menggunakan informasi transaksi untuk memeriksa akses.",
    ],
    [
      "Penyimpanan dan penghapusan",
      "Data profil dan catatan persetujuan disimpan selama akun aktif. Kamu bisa memperbarui profil melalui Edit profil. Untuk meminta akses, koreksi atau penghapusan akun dan data terkait, hubungi kami dari email terdaftar dengan subjek yang sesuai. Kami akan memverifikasi kepemilikan akun. Data yang harus dipertahankan untuk kewajiban hukum atau keamanan dapat disimpan sesuai kebutuhan. Salinan cadangan mengikuti siklus penyimpanan layanan.",
    ],
    [
      "Kontrol di perangkat",
      "Keluar dari akun hanya mengakhiri sesi di HP tersebut. Hapus proyek lokal dan video di galeri secara terpisah. Menghapus aplikasi tidak menghapus akun. Untuk data yang dikirim ke layanan pihak ketiga, kamu juga dapat menghubungi penyedia tersebut.",
    ],
    [
      "Perubahan dan kontak",
      "Periksa tanggal berlaku saat meninjau perubahan kebijakan. Hubungi kami untuk pertanyaan privasi atau jika kamu menduga ada penggunaan akun tanpa izin. Jangan kirim kata sandi atau kunci API melalui email.",
    ],
  ],
  terms: [
    [
      "Penggunaan Ngeklip",
      "Syarat ini berlaku untuk penggunaan Ngeklip yang dikelola oleh devbyjvlian. Gunakan aplikasi sesuai hukum yang berlaku. Jika kamu memerlukan izin orang tua atau wali untuk menggunakan layanan, dapatkan izin tersebut terlebih dahulu.",
    ],
    [
      "Akun dan keamanan",
      "Gunakan alamat email yang kamu kuasai. Pilih nama pengguna yang tidak menyamar sebagai orang lain atau melanggar hak pihak lain. Jaga kerahasiaan kata sandi dan kunci layanan. Segera hubungi kami jika ada aktivitas yang tidak kamu kenali.",
    ],
    [
      "Karya dan izin",
      "Kamu tetap memiliki hak atas karya yang kamu buat sesuai hak yang kamu miliki atas materi sumber. Pastikan kamu berhak mengimpor, memotong, mengolah, mengirim ke penyedia lain dan membagikan materi tersebut. Patuhi ketentuan platform sumber serta privasi orang yang terekam.",
    ],
    [
      "Aset dan template",
      "Ikuti lisensi dan persyaratan atribusi tiap aset, termasuk batasan penggunaan komersial. Akses ke suatu aset tidak otomatis memberi hak untuk menjual atau membagikan ulang berkas sumbernya.",
    ],
    [
      "Layanan pihak ketiga",
      "Fitur daring bergantung pada ketersediaan dan ketentuan penyedia. Penggunaan layanan dengan kunci pribadi dapat menghabiskan kuota atau kredit. Periksa pilihan penyedia dan biaya sebelum melanjutkan. Tinjau hasil analisis, teks dan waktu subtitle sebelum menerbitkan video.",
    ],
    [
      "Iklan dan pembelian",
      "Jika ditawarkan, manfaat iklan berhadiah berlaku sesuai keterangan sebelum kamu menonton. Periksa harga, periode, perpanjangan dan ketentuan pembelian sebelum menyetujui transaksi. Langganan yang dibeli di Google Play dapat dikelola melalui akun Google Play.",
    ],
    [
      "Penggunaan yang tidak diizinkan",
      "Jangan menyalahgunakan layanan, mengakses akun orang lain tanpa izin, mengganggu operasi aplikasi atau menyebarkan konten yang melanggar hukum. Kami dapat membatasi akses untuk menangani penyalahgunaan atau melindungi pengguna.",
    ],
    [
      "Ketersediaan dan tanggung jawab",
      "Simpan salinan media penting. Performa, hasil render dan ketersediaan fitur dapat berbeda sesuai perangkat dan koneksi. Kami tidak menjamin layanan selalu tersedia atau hasil otomatis selalu tepat. Hak pengguna yang dilindungi hukum tetap berlaku.",
    ],
    [
      "Berhenti menggunakan layanan",
      "Kamu dapat berhenti menggunakan aplikasi atau meminta penghapusan akun dari email terdaftar. Kelola langganan secara terpisah di tempat kamu membelinya. Jika syarat berubah, versi dan tanggal berlaku akan diperbarui. Hubungi kami untuk pertanyaan atau keberatan.",
    ],
  ],
};
