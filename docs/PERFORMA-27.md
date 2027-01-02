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
- [x] 27C · Optimasi sinkronisasi PiP dan audio serta uji navigasi waktu pada Samsung.
- [ ] Ukur selisih audio dan video dengan penanda terkalibrasi serta ulangi gestur multilayer di OPPO 4 GB.
- [x] 27D · Proxy lokal untuk pratinjau sumber utama dan PiP dari sumber sama.
- [ ] Bandingkan ekspor MP4 dengan proxy aktif dan nonaktif, termasuk sumber 4K dan video panjang.
- [x] 27E · Antrean untuk analisis dan pengambilan YouTube, transkripsi editor serta ekspor.
- [x] 27F · Pemulihan sisa impor dari rekomendasi berbasis caption YouTube.
- [x] 27G · Ukur waktu dan suhu render Samsung serta kurangi pembaruan progres berulang.
- [ ] 27G · Ukur konsumsi baterai tanpa pengisian USB pada render panjang.
- [x] 27H · Ulangi pengujian lintas perangkat termasuk OPPO 4 GB.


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

## 27C–D · Editor multilayer dan salinan ringan

2 Januari 2027, Samsung SM-F721B, APK arm64 tanpa Metro SHA-256 `F2889EF61A3C0A2156F6904DC7FD43503D877FEF60E3D969805B603B1292FF08`. Hasil ini terpisah dari OPPO.

- Saat pemutaran stabil, pemeriksaan jam PiP dan audio dilakukan sekitar 10 kali per detik tanpa mengurangi frekuensi animasi dan volume. Perubahan kecepatan, mundur dan lompatan besar segera diperiksa. Simulasi dua PiP dan satu trek audio pada 30 fps selama 10 detik menghasilkan 300 pemeriksaan dari sebelumnya 900.
- Pengaturan pratinjau menyediakan pilihan Otomatis atau Nonaktif. Video lokal dengan sisi panjang minimal 1920 piksel dan sisi pendek di atas target bisa mendapat salinan H.264 360p, 540p atau 720p. Pemutaran utama menunggu jeda sebelum berganti. PiP senyap dari sumber yang sama berbagi berkas. Kegagalan memakai sumber asli. File proxy tidak ditulis ke dokumen proyek atau parameter ekspor.
- Batas cache 256 MiB dan cadangan ruang kosong 256 MiB. Jika perkiraan ukuran terlalu besar atau durasi lebih dari 90 menit, video asli tetap digunakan. Proses dibatalkan saat ekspor atau masuk latar belakang. Cache yatim dibersihkan saat menyiapkan salinan baru.
- TypeScript, pemeriksaan teks rilis, 434 tes JavaScript dan 3 tes Kotlin ProxyCacheTest lulus.

| Pengukuran di Samsung | Frame tersendat / total | P95 UI | PSS sesaat |
| --- | ---: | ---: | ---: |
| Gaming Facecam, sampel saat putar | 2/67 | 15 ms | 250 MiB |
| Gaming Facecam, tiga geseran | 2/29 | 20 ms | 246 MiB |
| Gaming Squad Otomatis, putar, jeda dan geser | 2/123 | 11 ms | 307 MiB |
| Editor 1080p dengan salinan ringan, geser, putar dan jeda | 1/101 | 12 ms | 320 MiB |

Pratinjau template Facecam mencapai 4/4 detik. Squad mencapai 6/10 detik setelah digeser. Klip sintetis H.264 1920 × 1080, 30 fps dengan nada uji 9 detik menampilkan indikator Pratinjau ringan dan berhenti pada 7,023 detik. Editor ditutup tanpa menyimpan dan klip uji dihapus dari galeri. Cache internal tidak diperiksa langsung. Tidak ada ekspor, pengukuran selisih audio-video, pengujian multitouch, atau pembandingan proxy nonaktif di HP ini. Jumlah frame UI tidak menunjukkan frame video yang hilang atau peningkatan performa relatif.


## 27E–F · Antrean dan pemulihan impor

2 Januari 2027. APK arm64 tanpa Metro SHA-256 `9F3878FDEECC8A6117D0AA8A8DDE5C94C333BA0DE24270828F65B9B6B1100DBF`. Samsung SM-F721B berhasil diperbarui tanpa menghapus data. Android mencatat TotalTime 1114 ms. Beranda dan lima penanda tab tampil tanpa peringatan pembacaan proyek.

- Antrean dalam memori melayani pekerjaan sesuai urutan permintaan. Status ekspor native diperiksa sebelum memberi giliran, termasuk saat render masih berjalan setelah sesi JS berganti. Proxy mengalah ketika antrean sibuk. Pekerjaan yang dibatalkan saat menunggu tidak dimulai.
- Di hasil analisis berbasis caption YouTube, aktifkan **Ingat sisa impor di perangkat ini** sebelum mengimpor. Buka tautan yang sama pada akun dan perangkat yang sama lalu masuk ke panel analisis dan pilih **Lanjutkan impor** atau **Hapus antrean**. Pengguna tamu berbagi ruang tamu pada perangkat itu. Pemulihan tidak mengirim permintaan AI baru.
- SQLite menyimpan ID akun atau penanda tamu, ID video, batas waktu, pilihan Gaming Squad dan rekomendasi tersisa termasuk judul, alasan, waktu, skor serta metadata model. Tidak menyimpan rekaman audio, transkrip lengkap atau token akses dalam antrean. Setiap penyimpanan proyek dan pembaruan sisa pilihan terjadi dalam transaksi yang sama. Antrean selesai dihapus. Antrean berumur 24 jam tidak bisa dipulihkan dan dibersihkan saat aplikasi atau panel dibuka.
- Proses analisis yang belum menghasilkan rekomendasi dan impor berbasis transkripsi audio tidak dipulihkan lintas sesi. Ekspor yang terputus tetap menawarkan render ulang dari awal. Tidak ada pekerjaan AI otomatis saat aplikasi dibuka.
- TypeScript, pemeriksaan teks dan 442 tes otomatis lolos. Tes SQLite menutup database setelah klip pertama lalu mengimpor dua klip tersisa tanpa duplikasi. Tes juga mencakup kegagalan transaksi, persaingan pembaruan, perubahan akun, waktu kedaluwarsa serta pembatalan antrean.
- [ ] Uji gangguan proses Android saat mengimpor video berizin dan cek pembersihan berkas yang belum sempat tersimpan. Uji Samsung kali ini hanya mencakup instalasi dan pembukaan aplikasi, tanpa panggilan AI, unduhan video atau ekspor.


## 27G · Pemantauan ekspor

2 Januari 2027. Samsung SM-F721B, demo Senja tanpa edit, 1080p. Satu ekspor per APK tanpa Metro. Kedua MP4 di galeri berukuran 10.453.089 byte, 1080 × 1920, durasi 10,018 detik. Demo tidak membuat proyek tersimpan.

| Pengukuran | 27E–F | 27G |
| --- | ---: | ---: |
| Ketukan sampai penamaan MP4 sebelum salin | 2.019 ms | 1.876 ms |
| Ketukan sampai teramati tersimpan di MediaStore | 3.152 ms | 3.859 ms |
| CPU aplikasi hingga sampel pertama setelah penamaan | 1.790 ms | 1.780 ms |
| Keterlambatan sampel CPU | 26 ms | 149 ms |
| Suhu baterai awal → akhir | 35,9 → 35,9 °C | 36,4 → 36,6 °C |
| Suhu AP awal → akhir | 37,4 → 37,4 °C | 40 → 40 °C |
| Status termal Android | 0 → 0 | 0 → 0 |

Layanan membaca progres sekali per putaran dan memperbarui notifikasi saat persentase berubah. Panel ekspor menjeda pemeriksaan di latar belakang lalu memeriksa kembali saat aktif. Pengaturan enkode tetap sama. Waktu pengamatan galeri mencakup latensi kueri. Suhu awal berbeda dan satu pasang sampel belum menunjukkan percepatan atau penghematan energi yang konsisten.

Untuk mengulang, buka panel ekspor lalu jalankan `node scripts/render-bench.mjs SERIAL --check` dan `node scripts/render-bench.mjs SERIAL --export`. Gunakan ADB nirkabel tanpa pengisian untuk pengukuran baterai. Nilai `deviceDrainUah` adalah selisih muatan seluruh perangkat selama pengamatan, hanya tersedia jika kedua sampel menunjukkan pelepasan daya dan penghitung turun. Samsung mengisi lewat USB sehingga hasil kosong. Ulangi juga dengan ekspor panjang saat aplikasi berpindah ke latar belakang.

APK arm64 SHA-256 `A10704DAA8FF8D606BEDDAA57B4376EF47EA9EBEB22914E8060CB8F2D9109AF4`. TypeScript, pemeriksaan teks dan 443 tes otomatis lolos.


## 27H · Pengujian lintas perangkat

- [x] Siapkan perbandingan peluncuran dingin dan lima tab pada APK identik. Seluruh 445 tes otomatis lolos.
- [x] Ukur peluncuran dan navigasi di Samsung SM-F721B.
- [x] Ulangi pengukuran di OPPO CPH2387 dengan APK 27G yang sama.
- [x] Uji putar, jeda dan geser penanda waktu pada Gaming Squad manual dengan Senja di Samsung.
- [x] Ulangi skenario Senja di OPPO.
- [ ] Ukur sinkronisasi multilayer dengan penanda sintetis.
- [x] Ekspor lima menit di latar belakang pada Samsung dan periksa 12 penanda audio/video.
- [x] Ulangi ekspor latar belakang pada OPPO dan periksa MP4.
- [ ] Ukur konsumsi baterai tanpa pengisian.

Simpan editan, selesaikan onboarding dan biarkan kedua HP terbuka. Jalankan `npm run bench:app -- --pair SERI_OPPO SERI_SAMSUNG`. Skrip memeriksa SHA-256 APK mandiri, menjalankan skenario 27A secara berurutan, lalu memeriksa ulang APK sebelum menampilkan perbandingan. Mode satu perangkat tetap tersedia. Pengujian menutup paksa Ngeklip tiga kali per perangkat dan hanya mengetuk tab navigasi.

Setiap putaran melaporkan jumlah frame tersendat dibagi total frame dari kelima tab. P95 tertinggi berasal dari satu tab. Nilai PSS tertinggi hanya mencakup sampel setelah navigasi. Isi pustaka, kondisi suhu dan laju penyegaran layar bisa berbeda antarperangkat. Jangan gunakan hasil navigasi sebagai ukuran kelancaran pemutaran video.


### Samsung SM-F721B · APK 27G terverifikasi

Tiga peluncuran dingin mencatat 461, 255 dan 246 ms sampai frame pertama (median 255 ms). PSS masing-masing 198, 198 dan 194 MiB.

| Tab | Tersendat 1 | P95 ms 1 | PSS MiB 1 | Tersendat 2 | P95 ms 2 | PSS MiB 2 |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Proyek | 1/24 | 14 | 200 | 1/25 | 16 | 233 |
| Template | 1/25 | 48 | 212 | 1/24 | 14 | 234 |
| Komunitas | 1/25 | 14 | 221 | 3/23 | 23 | 237 |
| Pengaturan | 1/24 | 15 | 227 | 1/25 | 15 | 237 |
| Beranda | 1/25 | 17 | 230 | 1/25 | 15 | 240 |

Putaran pertama mencatat 5/123 frame tersendat (4,07%) dan putaran kedua 7/122 (5,74%). Periksa lagi pembukaan awal Template dan variasi Komunitas dengan lebih banyak sampel. PSS di Beranda naik 10 MiB antarputaran. Dua putaran belum cukup untuk menyimpulkan kebocoran memori.


### Samsung SM-F721B · Editor Gaming Squad manual

APK 27G, sesi aplikasi yang sudah berjalan. Dari Template pilih Gaming Squad manual, lalu **Coba dengan video Senja**. Pastikan durasi 10 detik dan trek Facecam serta Discord muncul. Ukur frame UI dengan gfxinfo yang direset sebelum setiap skenario. Catat PSS dan Swap PSS dengan dumpsys meminfo.

| Skenario | Hasil | Frame UI tersendat | P95 UI |
| --- | --- | ---: | ---: |
| Putar dari awal lalu jeda | 7,359 detik | 5/314 (1,59%) | 13 ms |
| Geser tiga kali, masing-masing 750 ms, ke sekitar 20%, 80% lalu 50% | 4,995 detik | 1/187 (0,53%) | 11 ms |

| Sampel | PSS MiB | Swap PSS MiB |
| --- | ---: | ---: |
| Beranda awal | 241,4 | 0,2 |
| Editor siap | 294,5 | 0,2 |
| Saat putar | 323,7 | 0,2 |
| Setelah tiga geseran | 345,0 | 0,2 |
| Setelah keluar ke detail template | 281,4 | 33,8 |
| Beranda setelah pembersihan | 256,6 | 24,5 |

Posisi akhir adalah pembacaan jam editor. Selisih 5 ms terhadap titik tengah juga dipengaruhi pembulatan koordinat sentuh. Data ini belum mengukur latensi seek, frame video yang terlewat, atau sinkronisasi audio dan kedua lapisan. PSS merupakan sampel sesaat, dan sebagian memori berpindah ke swap. Satu siklus belum menguji kebocoran memori. Proyek otomatis uji telah dihapus. Tidak ada ekspor atau panggilan AI.


### Samsung SM-F721B · Ekspor lima menit di latar belakang

APK 27G tanpa Metro. Sumber sintetis H.264 1920 × 1080, 30 fps, AAC mono 48 kHz, satu trek video dengan balok bergerak dan kilatan serta klik tiap detik. Tanpa edit tambahan. Hasil MP4 1080 × 1920, 300.000 ms, 7.724.214 byte.

| Pengukuran | Hasil |
| --- | --- |
| Home setelah layanan ekspor terdeteksi | 951 ms sejak mulai |
| Penamaan MP4 sebelum penyalinan | 39,661 detik |
| Hasil terdeteksi di MediaStore | 42,652 detik termasuk jeda kueri |
| PSS editor sebelum ekspor / saat render di latar belakang / setelah kembali | 380 / 350 / 251 MiB |
| Suhu baterai awal → akhir | 36,9 → 37,5 °C |
| Suhu sensor AP awal → akhir | 40,0 → 46,7 °C |
| Status termal Android awal → akhir | 0 → 0 |

Saat Ngeklip kehilangan fokus, layanan ekspor masih aktif. Setelah MP4 terbit, aplikasi kembali dengan status **Ekspor selesai**. Sumber uji dihapus dan hasil dipertahankan di galeri. PSS adalah sampel sesaat. USB mengisi baterai sehingga konsumsi daya belum terukur. Pola sederhana ini belum mewakili beban video gameplay multilayer.

Dengan FFmpeg di PATH atau variabel FFMPEG, jalankan `node scripts/export-timing.mjs generate-5m sumber.mp4`. Verifikasi sumber dengan `node scripts/export-timing.mjs check-5m sumber.mp4`. Impor ke editor dan pilih 1080p serta 30 fps. Dari panel ekspor, `node scripts/render-bench.mjs SERI --background` menekan Simpan sekali lalu Home saat layanan terdeteksi. Setelah selesai, periksa salinan hasil dengan `node scripts/export-timing.mjs check-5m hasil.mp4`.

Tiga jendela empat detik pada detik 0, 150 dan 296 masing-masing berisi 120 frame dan empat pasang penanda. Seluruh 12 selisih onset audio terhadap kilatan terukur +0,04 ms pada sumber maupun hasil. Tidak terlihat pergeseran tambahan pada titik sampel. Pemeriksaan ini mengukur waktu dalam berkas, bukan latensi speaker atau layar saat pratinjau.


### OPPO CPH2387 · Navigasi dan editor pada RAM 4 GB

APK 27G terverifikasi sama dengan Samsung. Peluncuran pertama setelah pembaruan 1.821 ms, berikutnya 776 dan 750 ms. Median 776 ms. PSS masing-masing 130, 141 dan 140 MiB. Samsung sudah memakai APK yang sama sebelum tiga peluncuran diukur.

| Tab | Tersendat 1 | P95 ms 1 | PSS MiB 1 | Tersendat 2 | P95 ms 2 | PSS MiB 2 |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Proyek | 7/30 | 150 | 152 | 4/51 | 28 | 179 |
| Template | 3/82 | 32 | 163 | 3/58 | 30 | 179 |
| Komunitas | 6/68 | 32 | 169 | 5/51 | 42 | 174 |
| Pengaturan | 4/73 | 36 | 174 | 3/48 | 28 | 172 |
| Beranda | 2/54 | 31 | 178 | 2/62 | 34 | 175 |

Frame UI tersendat sebanyak 22/307 (7,17%) lalu 17/270 (6,30%). Pembukaan pertama Proyek perlu ditelusuri dengan jumlah proyek dan thumbnail terkontrol.

| Gaming Squad manual dengan Senja | Hasil OPPO | Tersendat OPPO | P95 OPPO | Tersendat Samsung | P95 Samsung |
| --- | --- | ---: | ---: | ---: | ---: |
| Putar lalu jeda | 7,987 detik | 65/389 (16,71%) | 32 ms | 5/314 (1,59%) | 13 ms |
| Tiga geseran 750 ms | 5,000 detik | 13/212 (6,13%) | 40 ms | 1/187 (0,53%) | 11 ms |

PSS OPPO dalam MiB berturut-turut 169 di Beranda awal, 264 saat siap, 282 saat diputar, 280 setelah geseran, 315 setelah kembali ke detail template dan 208 di Beranda setelah demo dihapus. Swap PSS akhir 24 MiB. Sampel sesaat ini belum membuktikan kebocoran. Prioritaskan pengukuran biaya pembaruan UI dan sinkronisasi dua lapisan saat pemutaran. Gfxinfo tidak mengukur frame hasil dekode video.


### OPPO CPH2387 · Ekspor lima menit di latar belakang

Sumber identik dengan tes Samsung (SHA-256 `4A9F533725AE9132AD83F44A4163FA172CE93DBB2F3D39FEE10CDE811536BA80`). Home ditekan setelah layanan ekspor terdeteksi, sekitar 1,965 detik setelah mulai. Layanan tetap aktif, progres mencapai 72% saat diperiksa dan hasil terbit sebelum aplikasi dibuka kembali. Panel menampilkan **Ekspor selesai**. Proyek Senja dan sumber sintetis sudah dibersihkan. Satu MP4 hasil tetap di galeri.

| Pengukuran | OPPO | Samsung |
| --- | ---: | ---: |
| Waktu sampai penamaan MP4 | 309,870 dtk | 39,661 dtk |
| Waktu sampai hasil terdeteksi | 313,421 dtk | 42,652 dtk |
| PSS sebelum ekspor / sampel pertama saat render / setelah kembali (MiB) | 346 / 465 / 284 | 380 / 350 / 251 |
| Suhu baterai awal → akhir | 37,1 → 36,9 °C | 36,9 → 37,5 °C |
| Status termal Android awal → akhir | 0 → 0 | 0 → 0 |
| Durasi MediaStore (ms) | 300.011 | 300.000 |
| Ukuran MP4 1080 × 1920 (byte) | 12.651.068 | 7.724.214 |

Tiga jendela masing-masing 120 frame lolos. Selisih audio terhadap kilatan sama dengan sumber (+0,04 ms pada 12 penanda). Angka ini berlaku pada berkas sintetis satu lapisan. Kedua perangkat mengisi lewat USB. Sensor tipe 0 OPPO bernama CPU sehingga tidak dibandingkan langsung dengan AP Samsung.

Satu pengujian per HP menunjukkan selisih waktu sekitar 7,35 kali. Belum diketahui kontribusi encoder, efek, beban termal, pengaturan daya atau perpindahan ke latar belakang. Bandingkan render 1080p di depan dan latar belakang pada OPPO dengan sumber identik sebelum mengubah pengaturan kualitas. Untuk editor, ulangi Senja dengan nol, satu lalu dua lapisan video tambahan dan ukur frame UI saat pemutaran.


## 27I · Optimasi untuk RAM 4 GB

- [x] 27I.1 · Pisahkan waktu pemutar PiP dari tata letak kamera tetap. Ambil status awal pemutar sekali per instans dan ikuti perubahan melalui peristiwa pemutar.
- [ ] 27I.2 · Ukur biaya pemutaran Senja dengan nol, satu dan dua lapisan tambahan untuk menentukan sumber tersendat.
- [ ] 27I.3 · Telusuri pembukaan awal Proyek dengan pustaka dan thumbnail yang terkontrol.
- [ ] 27I.4 · Bandingkan ekspor di depan dan latar belakang pada OPPO dengan video lima menit identik.
- [ ] 27I.5 · Ukur PSS dan swap pada beberapa siklus buka dan tutup editor.

### 27I.1 · Tata letak kamera saat video diputar

Posisi pemutar tambahan tetap mengikuti jam keluaran, termasuk saat digeser mundur. Lapisan dengan animasi, titik akhir atau keyframe menerima waktu untuk menghitung posisi. Lapisan tetap memakai kembali tata letak selama properti dan konteks gestur tidak berubah. Perubahan ini tidak menyentuh kualitas pratinjau atau enkode ekspor.

TypeScript, pemeriksaan teks rilis dan 447 tes otomatis lolos. Tes baru memeriksa pemisahan nilai waktu untuk lapisan tetap serta perubahan waktu untuk animasi dan keyframe. Tes nilai ini tidak mengukur jumlah render React atau frame video terlewat.


OPPO CPH2387, APK arm64 tanpa Metro SHA-256 `D516EF103C96AEE7AB94C04CD078AD35C34AA5E98A445CCDA09B08E5420DF10D`. Demo Senja dengan Gaming Squad manual, Facecam dan Discord terkonfirmasi. Penghitung gfxinfo direset sebelum tiap skenario. Putaran kedua dan ketiga memakai tombol Awal klip pada proyek yang sama.

| Versi dan putaran | Putar tersendat | P95 putar | Geser tersendat | P95 geser | PSS putar / setelah geser |
| --- | ---: | ---: | ---: | ---: | ---: |
| 27G, satu sampel 27H | 65/389 (16,71%) | 32 ms | 13/212 (6,13%) | 40 ms | 282 / 280 MiB |
| 27I.1, pertama | 66/393 (16,79%) | 25 ms | 4/225 (1,78%) | 36 ms | 290 / 285 MiB |
| 27I.1, kedua | 57/400 (14,25%) | 25 ms | 26/120 (21,67%) | 24 ms | 286 / 247 MiB |
| 27I.1, ketiga | 89/283 (31,45%) | 27 ms | 14/126 (11,11%) | 21 ms | 230 / 235 MiB |

Ketiga geseran di setiap putaran berakhir pada 5,000 detik. PSS 267 MiB saat editor siap, 307 MiB setelah kembali ke detail template, 208 MiB di Beranda setelah demo dihapus. Tidak ada ekspor atau akses AI.

P95 lebih rendah pada sampel baru. Jumlah frame berbeda jauh antarputaran dan tingkat tersendat belum membaik secara konsisten. Pengukuran mode layar setelah putaran ketiga menunjukkan 60 Hz. Mode layar selama masing-masing putaran belum dicatat. Uji berikutnya perlu mencatat laju penyegaran dan mengulang kedua versi pada kondisi setara. Satu percobaan awal membuka Catatan Senja (teks tanpa PiP, 111/265 frame tersendat). Percobaan itu dipisahkan karena isi template berbeda.
