# Tahap 27 · Performa Ngeklip

## 27A · Pengukuran awal pada 2 Januari 2027

OPPO CPH2387, RAM 4 GB. APK release arm64 tanpa Metro dari kode aplikasi a0d2114, SHA-256 `B3450A9ACDFCB053D6D0350D9ADB930951D00946C5A3BF89BF41F72F6049C426`. Instalasi memperbarui aplikasi tanpa menghapus data. Tidak ada proyek yang dibuka.

Simpan pekerjaan, selesaikan onboarding, biarkan HP terbuka tanpa interaksi dan jalankan `npm run bench:app -- NOMOR_SERI_ADB`. Skrip menutup paksa Ngeklip tiga kali, memeriksa tab aktif lewat UI Automator di memori dan mengatur ulang penghitung gfxinfo aplikasi sebelum tiap ketukan. Hasil hanya ditampilkan di terminal. Nomor seri dan isi layar tidak dicatat dalam laporan.

| Peluncuran dingin | TotalTime Android (ms) | PSS setelah terbuka (MiB) |
| --- | ---: | ---: |
| Pertama setelah pembaruan | 2206 | 127 |
| Kedua | 705 | 141 |
| Ketiga | 768 | 147 |

Median 768 ms sampai frame pertama. Waktu hingga seluruh isi siap disentuh belum diukur. APK lama mencatat 832, 764 dan 903 ms pada tiga peluncuran yang diukur setelah satu percobaan awal. Kondisi pemasangan berbeda sehingga belum dapat menyimpulkan percepatan.

| Tujuan | Tersendat / total 1 | P95 ms 1 | PSS MiB 1 | Tersendat / total 2 | P95 ms 2 | PSS MiB 2 |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Proyek | 7/36 | 150 | 157 | 2/63 | 29 | 182 |
| Template | 1/91 | 27 | 162 | 1/55 | 40 | 184 |
| Komunitas | 5/86 | 38 | 174 | 2/53 | 32 | 186 |
| Pengaturan | 4/81 | 27 | 180 | 2/55 | 26 | 180 |
| Beranda | 1/63 | 26 | 182 | 4/73 | 30 | 183 |

P95 mengukur durasi frame UI dalam jendela sekitar dua detik setelah ketukan. Beranda sudah dimuat saat aplikasi dibuka. PSS diambil setelah konfirmasi tab, sehingga puncak sesaat bisa terlewat. Dua putaran belum cukup untuk menilai kebocoran memori.

## Prioritas berikutnya

- [x] 27A · Pengukuran pembukaan dan lima tab utama di OPPO.
- [ ] 27B · Profilkan pembacaan SQLite, validasi dokumen dan thumbnail Proyek. Saat ini daftar meminta hingga 21 dokumen untuk halaman pertama dan memasang enam kartu awal. Ukur sebelum mengubah cache, ulangi dengan jumlah proyek yang sama dan periksa bahwa perubahan proyek tetap terlihat.
- [ ] 27C · Ukur gestur, seek dan sinkronisasi multilayer pada perangkat yang sama.
- [ ] 27D · Evaluasi proxy untuk sumber berat dengan ekspor dari sumber asli.
- [ ] 27E–H · Antrean, pemulihan, suhu saat render dan pengujian lintas perangkat.
