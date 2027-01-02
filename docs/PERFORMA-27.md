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
- [x] 27B.1 · Siapkan tampilan awal Proyek saat Beranda senggang dan ukur ulang navigasi.
- [ ] Pisahkan biaya toolbar, daftar dan thumbnail dalam pengujian terkontrol dengan proyek sintetis yang sama.
- [ ] 27C · Ukur gestur, seek dan sinkronisasi multilayer pada perangkat yang sama.
- [ ] 27D · Evaluasi proxy untuk sumber berat dengan ekspor dari sumber asli.
- [ ] 27E–H · Antrean, pemulihan, suhu saat render dan pengujian lintas perangkat.


## 27B · Ringkasan proyek dan pemuatan sesuai kebutuhan

- [x] Beranda, Proyek dan pemilih proyek Template mengambil ringkasan SQLite. Hanya pilihan pengguna yang memuat dan memvalidasi dokumen lengkap. Cache mempertahankan referensi ringkasan yang sama. Daftar memasang hingga empat kartu pada batch pertama.
- [x] Uji SQLite untuk durasi lama, pencarian, urutan, pemuatan bertahap, perubahan, penghapusan dan penggunaan kembali ringkasan. Total 427 tes otomatis lolos.
- [x] OPPO CPH2387, 2 Januari 2027, APK arm64 tanpa Metro `649768A5925AB2A0DCDE190C1B42508CB216034FA6F502AA2B45053D6F92D7E7`, metode 27A. Tidak membuka proyek pengguna.

Peluncuran dingin 1302, 794 dan 780 ms dengan PSS 124, 133 dan 135 MiB. Median 794 ms dibandingkan 768 ms sebelumnya.

| Tujuan | Tersendat / total 1 | P95 ms 1 | PSS MiB 1 | Tersendat / total 2 | P95 ms 2 | PSS MiB 2 |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Proyek | 8/40 | 121 | 143 | 2/51 | 28 | 168 |
| Template | 2/73 | 36 | 151 | 2/55 | 27 | 169 |
| Komunitas | 5/72 | 28 | 156 | 3/43 | 32 | 170 |
| Pengaturan | 3/67 | 26 | 163 | 3/44 | 29 | 168 |
| Beranda | 1/46 | 24 | 166 | 4/62 | 26 | 172 |

Jalankan `node scripts/project-list-bench.mjs` untuk simulasi 21 proyek dengan masing-masing 300 subtitle di komputer. Ukuran hasil kueri dalam JSON turun dari 343.584 ke 2.082 byte. Median waktu baca dan validasi awal turun dari 3,235 menjadi 0,144 ms untuk 31 sampel setelah pemanasan. Angka ini hanya untuk data sintetis di komputer.

Pada OPPO, PSS tertinggi yang teramati turun dari 186 ke 172 MiB. Proporsi frame tersendat saat pertama membuka Proyek tetap sekitar 20% walaupun P95 turun. Satu putaran per kondisi belum membuktikan hubungan sebab akibat. Pengujian lanjutan perlu memisahkan biaya pemasangan toolbar, daftar dan thumbnail memakai proyek sintetis yang sama. Uji membuka proyek dan opsi pada perangkat masih perlu dilakukan dengan data uji.


## 27B.1 · Persiapan tab Proyek

OPPO CPH2387, 2 Januari 2027, APK arm64 tanpa Metro `2674B66B65AAA76932FC981CEEE4620811E6D3A2170D53E2FB0F18E590473D4F`. Pengukuran mengikuti metode 27A. Tidak ada proyek yang dibuka. Seluruh 428 tes otomatis lolos.

Beranda menunggu 900 ms lalu menjadwalkan persiapan tab Proyek saat senggang. Pekerjaan yang belum dimulai dibatalkan jika Beranda ditinggalkan. Kueri daftar proyek menunggu fokus tab. Toolbar memakai memo dan callback stabil untuk mengurangi render ulang saat data tiba.

Peluncuran dingin 1172, 770 dan 667 ms dengan PSS 121, 139 dan 142 MiB. Median 770 ms dibanding 794 ms pada 27B.

| Tujuan | Tersendat / total 1 | P95 ms 1 | PSS MiB 1 | Tersendat / total 2 | P95 ms 2 | PSS MiB 2 |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Proyek | 7/47 | 69 | 150 | 4/48 | 27 | 175 |
| Template | 2/75 | 34 | 159 | 2/44 | 32 | 175 |
| Komunitas | 3/70 | 27 | 166 | 2/44 | 27 | 176 |
| Pengaturan | 3/69 | 27 | 171 | 4/47 | 30 | 178 |
| Beranda | 2/48 | 30 | 176 | 3/59 | 32 | 178 |

Dibanding 27B, P95 frame pertama kali masuk Proyek turun dari 121 ke 69 ms dan proporsi tersendat dari 20% ke 14,9%. Saat kembali, P95 berubah dari 28 ke 27 ms tetapi proporsi tersendat naik dari 3,9% ke 8,3%. PSS tertinggi terukur naik dari 172 ke 178 MiB. Satu sampel tiap kunjungan belum cukup untuk menyimpulkan peningkatan konsisten. Skenario menunggu Beranda sebelum ketukan dan tidak mengukur frame selama persiapan atau ketukan sebelum 900 ms.
