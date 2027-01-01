# Roadmap Ngeklip

**Status per 1 Januari 2027 · 25E terpasang di OPPO CPH2387. Katalog 25D terhubung di konfigurasi lokal.** Delapan tahap tampilan utama sudah diterapkan. Template proyek mendukung penggantian media dan pratinjau bergerak. Uji perangkat UI-04 hingga UI-06 masih terbuka.

Mengikuti [spesifikasi v1.3](docs/Ngeklip_Technical_Specification_v1.3.md). Nomor fase mengikuti §14. Pengerjaan UI fase 3 dimulai lebih awal. Centang berlaku untuk pekerjaan yang tertulis pada baris itu. Pengujian perangkat dicatat terpisah.

## Ringkasan menuju beta

| Area | Sudah tersedia | Pekerjaan berikutnya |
| --- | --- | --- |
| UI-01–03 | Beranda, Proyek, panduan dan akun | Uji layar kecil, teks besar, proyek bermasalah dan mode tanpa login |
| UI-04–06 | Pemilih sumber, impor bertahap dan halaman Pengaturan terpisah | Uji alur impor dan pengaturan di HP dalam kedua tema |
| UI-07–08 | Katalog template, profil lokal dan komunitas demo | Periksa layar kecil, skala teks besar dan kedua tema |
| AI dan akun | Kunci akun terenkripsi dan modul YouTube berfungsi di HP kedua | Uji Auto Free hingga hasil di Android 16, transfer dua HP dan akurasi kata Whisper Large lokal |
| Pustaka dan beta | 30 kandidat beta dan uji publik Supabase | Periksa hak distribusi, terbitkan paket beta, uji editor di HP kelas menengah, lalu buka tes tertutup |
| Monetisasi | Tautan Trakteer, halaman informasi Nova dan preferensi promo | Implementasikan iklan setelah ekspor, Nova bebas iklan dan pengiriman promo dengan persetujuan |

## Agenda perbaikan UI aplikasi

Cakupan meliputi lima tab utama, onboarding, akun, halaman detail dan alur impor sampai proyek siap dibuka. Pertahankan semua fitur. Kanvas, timeline, panel alat dan layar ekspor editor tetap di agenda terpisah.

### Prioritas 1 · Alur harian

- [x] **UI-01A · Tata letak.** Jarak, lebar kartu dan ukuran judul bagian Beranda menyesuaikan ruang layar. Uji hitungan lebar kartu pada 320–800 dp dengan skala teks 100%, 130% dan 200%.
- [x] **UI-01B · Header.** Logo transparan, nama aplikasi dan tombol profil 48 dp. Pengaturan tema tetap di Pengaturan.
- [x] **UI-01C · Proyek Baru.** Ilustrasi klip, empat pintasan sumber yang bisa tersusun dua baris dan opsi demo Senja saat belum ada proyek.
- [x] **UI-01D · Proyek terbaru.** Maksimal tiga kartu berisi thumbnail, durasi, waktu edit dan akses Lanjut edit di atas template.
- [x] **UI-01E · Template pilihan.** Enam gaya bawaan dalam daftar horizontal dengan akses favorit dan pratinjau.
- [x] **UI-01F · Navigasi.** Lima tab dengan label adaptif dan indikator aktif bergradasi.
- [x] **UI-01G · OPPO CPH2387.** APK arm64 tanpa Metro, lebar sekitar 424 dp dan skala teks 90%. Hierarki aksesibilitas menunjukkan tombol Proyek Baru, empat pintasan, kartu proyek dan lima tab tanpa menggulir. Uji Pengaturan → Template → Kembali Android → Pengaturan → Beranda lulus.
- [ ] **UI-01G · Verifikasi tambahan.** Periksa Beranda kosong dan berisi di perangkat 360 dp, teks 130%, serta kedua tema. Pastikan pada ukuran teks standar proyek terakhir dan Proyek Baru bisa dijangkau tanpa menggulir.
- [x] **UI-02A · Pencarian dan filter.** Gabungkan nama, urutan dan filter durasi akhir sebelum paginasi. Tambahkan atur ulang hasil kosong dan coba lagi jika pembacaan gagal.
- [x] **UI-02B · Kartu proyek.** Daftar dan kisi dua kolom dengan thumbnail, waktu edit, durasi, rasio, judul dua baris serta tombol opsi 48 dp.
- [x] **UI-02C · Tindakan.** Beri identitas proyek di menu, pisahkan Hapus dari Ubah nama dan Duplikasi, pertahankan konfirmasi sebelum menghapus.
- [x] **UI-02D · OPPO CPH2387.** Uji APK tanpa Metro. Daftar → kisi → daftar, filter di atas 60 detik → semua durasi, pencarian kosong → bersihkan → daftar muncul kembali. Tidak ada proyek dibuka atau diubah.
- [ ] **UI-02D · Verifikasi tambahan.** Periksa proyek dengan nama panjang, sumber hilang, keyboard saat mengganti nama dan posisi gulir setelah kembali dari editor menggunakan data uji.
- [x] **UI-03A · Panduan.** Panduan satu layar dan akses lokal. Masuk atau daftar langsung membuka layar akun dari panduan awal, Profil dan menu transfer.
- [x] **UI-03B · Formulir.** Tab Masuk dan Daftar, tombol tampilkan kata sandi, validasi lokal, langkah konfirmasi email dan pesan kesalahan tanpa respons mentah.
- [x] **UI-03C · Profil dan akun.** Pisahkan profil perangkat dari sesi Supabase. Sediakan Kelola akun, pembatalan transfer, konfirmasi keluar lokal dan informasi penyimpanan kunci.

### Prioritas 2 · Impor, AI dan pengaturan

- [x] **UI-03D · OPPO CPH2387.** APK tanpa Metro mempertahankan sesi. Kelola akun, kartu transfer, panduan dari Pengaturan dan navigasi kembali lulus.
- [ ] **UI-03E · Mode lokal.** Cek keyboard dan formulir dari panduan pada perangkat tanpa sesi.
- [x] **UI-04 · Pilih sumber.** Selaraskan nama dan ikon Galeri, Tautan, YouTube dan Klip AI di Beranda dan Proyek Baru. Jelaskan kapan harus memilih tautan MP4 atau YouTube. Saat tautan gagal, tampilkan penyebab di dekat isian dan pertahankan URL agar bisa diperbaiki.
- [x] **UI-05 · Analisis dan impor klip.** Tampilkan persetujuan sebelum pengiriman data, model aktif, progres per tahap dan tindakan lanjut saat gagal. Pada hasil, tampilkan waktu, durasi, pratinjau dan jumlah pilihan. Uji impor sebagian gagal agar klip yang berhasil tetap mudah ditemukan di Proyek.
- [x] **UI-05A · Impor bertahap.** Uji kegagalan jaringan, penyimpanan dan pembatalan setelah proyek pertama tersimpan. Lanjutkan hanya pilihan yang tersisa.
- [x] **UI-04/05 · Instalasi.** APK tanpa Metro dari commit `aa72627` berhasil dipasang di OPPO CPH2387 sebelum pembaruan UI-06.
- [ ] **UI-05B · Uji perangkat.** Periksa empat pintasan, koreksi URL, progres analisis, pratinjau dan navigasi ke Proyek pada tema gelap dan terang.
- [x] **UI-06 · Pengaturan.** Tampilkan daftar menu berkelompok dengan ikon, judul, ringkasan nilai aktif dan chevron. Setiap menu membuka halaman tersendiri dengan tombol kembali. Hindari dropdown bertumpuk di halaman utama.
  - [x] **Akun.** Profil saya, Akun dan keamanan, Langganan Nova.
  - [x] **Preferensi.** Tampilan, Pratinjau video, Preferensi ekspor, Penyimpanan dan Notifikasi.
  - [x] **Notifikasi.** Sediakan sakelar **Promo dan penawaran** yang awalnya nonaktif. Minta izin sistem jika diperlukan saat pengguna memilih untuk mengaktifkannya. Jika izin ditolak, tampilkan status dan tautan ke pengaturan Android. Mematikan promo tetap mempertahankan notifikasi progres ekspor.
  - [x] **AI.** Pisahkan Penyedia AI, Model AI dan Transfer API key. Beri akses langsung dari Profil ke transfer kunci. Tampilkan status penyedia, pilihan gratis yang sesuai tugas lebih dahulu dan penanda biaya yang jelas.
  - [x] **UI-06 · Build dan instalasi.** Commit `a7f9512` lulus pemeriksaan TypeScript, 309 tes JavaScript dan 131 tes Kotlin. APK arm64 tanpa Metro terpasang sebagai pembaruan di OPPO CPH2387. APK UI-04/05 disimpan sebagai cadangan.
  - [ ] **UI-06 · Navigasi.** Buka tiap kategori, uji tombol Kembali Android dan pastikan ringkasan berubah setelah mengganti tema atau preferensi ekspor.
  - [ ] **UI-06 · Notifikasi.** Uji penolakan izin, tautan ke pengaturan Android dan progres ekspor saat promo mati.
  - [ ] **UI-06 · AI.** Uji koneksi gagal, kuota habis, kode salah dan transfer kedaluwarsa tanpa menampilkan API key.
  - [x] **Lainnya.** Privasi dan penggunaan, Bantuan, Tentang Ngeklip.
  - [x] Tambahkan tombol **Dukung lewat Trakteer** di Pengaturan menuju [@devbyjvlian](https://trakteer.id/devbyjvlian). Pertahankan sebagai tautan langsung di kelompok Lainnya saat desain baru diterapkan. Dukungan bersifat sukarela dan terpisah dari Nova.

### Prioritas 3 · Koleksi dan identitas

- [x] **UI-07A · Koleksi.** Bedakan katalog, favorit dan Template Saya. Sediakan tindakan yang sesuai saat koleksi kosong.
- [x] **UI-07B · Kartu dan detail.** Samakan pratinjau, judul dan penanda favorit pada daftar dan halaman detail di kedua tema.
- [x] **UI-07C · Tindakan.** Tampilkan Buat template di Template Saya. Bedakan Gunakan untuk memulai proyek dari Ubah untuk menyunting template milik sendiri.
- [x] **UI-07D · Navigasi.** Pertahankan koleksi aktif, pencarian dan posisi gulir saat kembali dari halaman detail.
- [x] **UI-07E · OPPO CPH2387.** APK tanpa Metro, 311 tes JavaScript dan 131 tes Kotlin lulus. Uji kontrol UI di tema gelap dan terang. Cek katalog, unduhan kosong, favorit, pencarian, posisi gulir, buat, ubah dan hapus template demo. Gunakan membuka pemilih sumber. Tema serta favorit dipulihkan.
- [ ] **UI-07E · Uji lanjutan.** Terapkan ke video demo sampai editor, bandingkan hasil dengan pratinjau dan cek saat kembali. Uji ini belum dilakukan di HP.
- [x] **UI-08 · Profil dan Komunitas.** Pisahkan identitas lokal, level kreator, akun dan status langganan. Ringkas statistik sekunder. Bedakan profil sendiri dari halaman kreator lain. Tandai konten demo dan interaksi lokal agar pengguna tahu apa yang dipublikasikan.
- [x] **UI-08 · OPPO CPH2387.** APK arm64 tanpa Metro. Verifikasi kontrol Profil saya, level, akun, paket dan profil demo Nara Pagi. Pencarian @nara menampilkan dua template dan tetap aktif setelah kembali dari Lampu Kota. Hasil kosong dapat diatur ulang ke enam template Populer. TypeScript, 312 tes JavaScript dan 131 tes Kotlin lulus.
- [ ] **UI-08 · Verifikasi tambahan.** Cek nama panjang, teks 130%, kedua tema dan mode tanpa akun.

### UI-09 · Tipografi dan bahasa rilis

- [x] Rapikan pesan versi aplikasi, YouTube, ekspor, AI, akun dan komunitas. Tandai profil serta aktivitas contoh secara jelas. Pertahankan informasi biaya, izin dan tujuan pengiriman data.
- [x] Sesuaikan tinggi baris judul, label dan pesan kesalahan. Tombol bersama memiliki tinggi minimal 48 dp dan label dapat membungkus. Pertahankan ukuran teks yang disusun pengguna pada kanvas.
- [x] Jalankan `node scripts/check-release-copy.mjs` sebelum pengemasan rilis melalui Gradle. Pemeriksaan mencakup literal TypeScript, JSX, dialog Kotlin dan sumber strings.xml modul video. Teks dari pengguna atau penyedia eksternal tidak tercakup.
- [x] APK UI-09 arm64 tanpa Metro berhasil dibuat. Pemeriksaan manual paket menemukan 0 dari 25 frasa lama dan 6 dari 6 contoh pengganti. Gradle menjalankan audit sumber, TypeScript lulus, 334 tes JavaScript dan 134 tes Kotlin lulus.
- [ ] Verifikasi visual APK pada layar kecil dengan kedua tema dan teks 100% serta 130%. Periksa tab, tombol panjang, pesan kesalahan, label proyek dan pembaca layar.

### Pemeriksaan setiap tahap

- [ ] Bandingkan tampilan sebelum dan sesudah dengan data demo pada layar kecil dan sedang, tema terang dan gelap, serta ukuran teks standar dan 130%. Periksa kontras, label pembaca layar, target sentuh minimal 48 dp dan tombol Kembali Android.
- [ ] Periksa keadaan kosong, memuat, berhasil, gagal dan offline jika relevan. Pastikan keyboard tidak menutup tindakan utama dan pilihan pengguna tidak hilang setelah kembali.
- [ ] Jalankan typecheck dan tes terkait. Catat hasil uji perangkat secara terpisah. Tandai setiap tahap selesai setelah perilaku yang dijelaskan terverifikasi.

## Antrean pengujian video yang tetap dijadwalkan

1. Uji **Coba editor** di HP 6–8 GB RAM. Periksa keterbacaan teks, keyboard, respons garis waktu, dan pemulihan proyek.
2. Validasi pemilihan rentang MP4 dengan dan tanpa HTTP Range.
3. Perluas uji ekspor 9:16 ke video galeri dengan audio. Bandingkan bingkai, posisi teks, waktu potong, dan sinkronisasi audio dengan pratinjau.

## Fase 0 · Fondasi

- [x] Buat navigasi Beranda, Proyek, Template, Komunitas dan Pengaturan.
- [x] Pisahkan editor dari lima tab utama. Kembali dari editor menuju tab asal, dengan konfirmasi jika ada perubahan.
- [x] Terapkan riwayat tab untuk tombol Kembali Android, penanda tab aktif, serta ketuk ulang untuk menggulir ke atas.
- [ ] Uji di HP kecil dan sedang. Pastikan label tab terbaca, keyboard tidak menutupi navigasi, dan posisi daftar tetap saat kembali dari editor.
- [x] Tambahkan mode Ikuti sistem, Terang dan Gelap dengan preferensi lokal dan tes kontras.
- [ ] Periksa perubahan tema di HP, termasuk setelah aplikasi ditutup dan dibuka ulang, serta tampilan editor saat keyboard aktif.

- [x] Siapkan Expo SDK 58, TypeScript, Expo Router dan alur pengembangan Expo Go.
- [x] Hubungkan modul Kotlin untuk memeriksa sumber MP4 melalui Expo Modules API.
- [x] Buat migrasi SQLite pertama dan penyimpanan proyek lokal.
- [x] Ikon Ngeklip dari IconKitchen terpasang di beranda dan launcher Android, termasuk versi adaptif dan monokrom.
- [x] Lulus pemeriksaan tipe, [tes otomatis](tests/clip.test.mjs), bundel Android dan build APK debug ARM64.
- [ ] Pasang build pengembangan pada perangkat uji dan verifikasi panggilan Kotlin serta migrasi setelah pembaruan.
- [ ] Lengkapi skema §8, migrasi proyek lama, repositori data, dan pengelolaan state editor dengan Zustand.
- [x] Siapkan lingkungan Supabase dan pisahkan kredensial dari repo.
- [ ] Jalankan pemeriksaan tipe, tes dan build Android di CI.

### Beranda

- [x] Panduan awal satu layar dengan login opsional, akses langsung tanpa akun dan tombol buka ulang di Pengaturan.

- [x] Tampilkan logo transparan, tombol Proyek Baru, pilihan sumber dan akses cepat Galeri serta Tautan.
- [x] Tampilkan tiga proyek terbaru dengan durasi, rasio, waktu edit dan akses ke semua proyek.
- [x] Sediakan tiga contoh gaya teks lokal yang bisa dibuka dengan video Senja dan disimpan sebagai proyek.
- [x] Tampilkan thumbnail video galeri di Beranda serta daftar dan grid Proyek setelah proyek disimpan.
- [x] Buat otomatis thumbnail yang hilang pada proyek galeri lama dan tampilkan juga di pemilih proyek Template.
- [x] Verifikasi di Expo Go Android bahwa thumbnail proyek galeri lama berhasil dibuat dan dimuat lagi saat kartu ditampilkan ulang.
- [ ] Uji thumbnail impor baru dan duplikat setelah aplikasi ditutup dan dibuka ulang.
- [ ] Tambahkan Supporter dan status antrean saat layanan terkait siap.
- [x] Hubungkan Klip AI ke pemilih MP4 dan panel AI editor.
- [x] Hubungkan pintasan YouTube ke pemeriksaan metadata dan pilihan rentang MP4 lokal (§21A).

### Proyek

- [x] Tambahkan pembuatan proyek, pencarian nama di seluruh koleksi, empat pilihan pengurutan, serta tampilan daftar dan grid.
- [x] Simpan preferensi tampilan dan muat koleksi secara bertahap, 20 proyek per halaman.
- [x] Pisahkan nama khusus dari caption serta sediakan duplikasi dan penghapusan dengan konfirmasi.
- [x] Uji migrasi dan penggunaan video bersama di [tes SQLite](tests/projects.test.mjs).
- [ ] Uji di Android dengan video lokal, termasuk penghapusan salinan terakhir dan pembukaan kembali proyek setelah aplikasi dimulai ulang.
- [ ] Tampilkan riwayat ekspor setelah jalur render tersedia.

### Template

- [x] Sediakan enam gaya teks lokal, pencarian dan filter favorit tersimpan.
- [x] Gunakan kanvas editor untuk pratinjau 9:16 dan sediakan demo Senja.
- [x] Terapkan gaya ke video galeri, tautan MP4 atau proyek lama tanpa menimpa teks yang sudah terisi.
- [ ] Uji favorit setelah aplikasi dimulai ulang, pembatalan perubahan dan penyimpanan proyek di perangkat fisik.

### Template Saya

- [x] Buka koleksi pribadi dari Profil dan tab Template.
- [x] Buat template dengan nama, teks contoh, posisi, ukuran, warna dan pratinjau 9:16.
- [x] Simpan gaya dari menu Teks di editor tanpa menyertakan video atau tautan sumber.
- [x] Cari, edit dan hapus template pribadi dengan konfirmasi penghapusan.
- [x] Tandai template pribadi sebagai favorit dan gunakan kembali pada video baru atau proyek lama.
- [x] Uji penyimpanan dan migrasi SQLite serta pastikan penghapusan template tidak mengubah proyek lama di [tes otomatis](tests/my-templates.test.mjs).
- [ ] Uji pembuatan dan penggunaan ulang di HP kelas menengah dalam mode terang dan gelap. Periksa koleksi setelah aplikasi dibuka ulang.
- [x] Tambahkan dukungan template multilapis lokal melalui Kombinasi edit pada tahap 24H.
- [ ] Tambahkan impor dan ekspor JSON.
- [ ] Hubungkan publikasi dan koleksi komunitas pada fase 5.

### 5. Komunitas · Fondasi UI

- [x] Sediakan katalog demo dengan pencarian, kategori, profil kreator, detail template dan urutan populer atau terbaru.
- [x] Simpan suka, koleksi unduhan dan alasan laporan secara lokal. Hubungkan gaya ke editor dan tab Template.
- [ ] Verifikasi pergantian layar serta penyimpanan aktivitas pada HP fisik.
- [ ] Hubungkan layanan publikasi, autentikasi, unduhan jaringan dan moderasi pada fase 5.

### Profil saya

- [x] Buka profil sendiri dari Beranda atau Pengaturan. Nama, bio dan avatar inisial disimpan atau dibentuk di perangkat.
- [x] Hitung level kreator, progres, jumlah proyek, total durasi dan aktivitas dari data lokal.
- [x] Pisahkan level kreator dari status akses akun dan sinkronisasi.
- [ ] Sambungkan identitas online dan status Supporter yang terverifikasi saat backend tersedia.

### 6. Pengaturan · Fondasi UI

- [x] Sediakan profil lokal, tema, pilihan buffer pemutar dan preferensi ekspor.
- [x] Tampilkan kapasitas penyimpanan, ukuran impor, cache video dan jumlah proyek. Sediakan pembersihan cache serta unduhan demo terpisah.
- [x] Tampilkan status AI dan Supporter, penjelasan privasi, izin sumber dan versi aplikasi.
- [ ] Uji buffer dan pembersihan cache pada perangkat fisik. Hubungkan preferensi ekspor, akun, kunci AI, pembelian dan pemulihan saat layanan tersedia.

## Fase 1 · Sumber video

- [x] Sertakan video demo Senja dan poster statis di [beranda](src/app/index.tsx).
- [x] Validasi URL HTTPS, status 206, Content-Range, ukuran respons, jenis media dan header ftyp sebelum membuka MP4 di Expo Go dan modul Kotlin.
- [x] Uji pemeriksaan awal dengan [server lokal](tests/mp4.test.mjs) untuk respons terpecah, pengalihan, Range yang diabaikan dan data berlebih. Tawarkan impor galeri saat tautan gagal.
- [ ] Verifikasi tautan HTTPS langsung di Expo Go dan build Android pada perangkat fisik.
- [x] Hubungkan pratinjau MP4 dan pembacaan durasi ke pemutar.
- [ ] Satukan adapter video lokal, MP4 dan HLS melalui kontrak §4.4.
- [x] Hubungkan pemilih video Android, penyimpanan privat dan pembukaan proyek lokal ke editor.
- [ ] Uji impor video dari galeri, pembatalan dan pembukaan ulang proyek di HP setelah aplikasi dimulai ulang.
- [x] Periksa header impor galeri dan dukungan trek di pemutar. Tampilkan durasi sumber, resolusi, FPS, codec dan ukuran lokal jika tersedia.
- [ ] Lengkapi metadata audio dan rotasi serta periksa akurasi metadata pada perangkat fisik.
- [ ] Ambil rentang MP4 berdasarkan timestamp dan dependensi dekode. Uji server tanpa Range dan hindari unduhan penuh diam-diam.
- [ ] Dukung HLS non-DRM dengan beberapa resolusi, audio terpisah dan pemilihan segmen.
- [ ] Ekstrak audio dan kelola cache privat, batas ruang, pembatalan serta pembersihan.
- [ ] Uji URL kedaluwarsa, pengalihan, sumber terlarang, DRM dan gangguan jaringan. Tampilkan cara pemulihan yang sesuai.

## Fase 2 · Render dan galeri

- [x] Buat jalur Media3 Transformer untuk potong, crop, skala, teks dan ekspor H.264/AAC.
- [ ] Tentukan kemampuan tiap mesin, integrasikan fallback FFmpeg dan inventarisasikan lisensi codec.
- [x] Simpan hasil melalui MediaStore. Uji Senja di OPPO CPH2387 dengan dua bagian dan dua teks bergantian. Android memutar MP4 720 × 1280 berdurasi 4,96 detik untuk pilihan 5 detik.
- [ ] Uji ketepatan durasi, audio sumber, video panjang dan perangkat kedua.
- [x] Tampilkan progres, pembatalan, kegagalan serta opsi mencoba ulang.
- [ ] Jalankan antrean render serial. Simpan status dan titik pemulihan di SQLite.
- [ ] Uji WorkManager untuk pekerjaan yang dapat ditunda. Pulihkan proses yang dihentikan dari tahap aman.
- [x] Bersihkan berkas sementara saat render selesai, gagal atau dibatalkan. Uji pembatalan Senja tanpa menambah berkas galeri.
- [ ] Periksa sisa berkas jika proses Android dihentikan paksa.

## Fase 3 · Editor

### UI dan proyek

- [x] Terapkan palet ikon Ngeklip pada tombol, timeline dan aksen beranda.
- [x] Buat [kanvas 9:16](src/screens/editor.tsx) dengan pilihan Isi layar dan Pas di layar.
- [x] Tambahkan pemutaran rentang, penanda awal dan akhir, serta langkah 0,1 detik.
- [x] Tampilkan hingga delapan thumbnail di timeline galeri dan demo. Geser posisi putar dan batas potong. Pertahankan skala waktu untuk tautan MP4.
- [x] Verifikasi pemuatan delapan frame demo Senja di Expo Go Android dan uji logika batas potong otomatis.
- [ ] Uji gestur, ketepatan posisi dan performa timeline pada video galeri panjang di HP kelas menengah.
- [x] Tambahkan satu teks dengan pilihan posisi, ukuran dan warna.
- [x] Geser, cubit dan putar teks pada kanvas. Tampilkan panduan tengah serta pilihan font, garis tepi, bayangan dan latar. Simpan gaya di proyek dan template.
- [ ] Uji gestur dua jari, ketepatan panduan dan teks panjang pada perangkat fisik.
- [x] Simpan, buka dan perbarui proyek. Konfirmasi sebelum membuang perubahan.
- [x] Batasi buffer pratinjau, pisahkan pembaruan waktu dari kanvas dan muat daftar proyek bertahap.
- [ ] Uji keyboard, teks panjang, layar kecil dan perpindahan tab saat video diputar.
- [ ] Tutup aplikasi, buka kembali dan pastikan sumber, waktu, bingkai serta teks tetap sama.

### Tahap 9 · Ruang kerja editor

- [x] Pertahankan kanvas saat panel digulir, ringkas toolbar dan tampilkan kontrol sesuai lapisan.
- [x] Tampilkan jalur video, teks bertiming dan audio sumber. Sediakan layar penuh dengan pemutar yang sama.
- [x] Uji pratinjau layar penuh dan geser teks pada Senja di OPPO CPH2387.

### Tahap 10–11 · Video, teks dan audio

- [x] Gunakan dokumen editor berversi dengan validasi Zod, simpan otomatis dan riwayat urungkan/ulangi hingga 40 perubahan.
- [x] Perbesar timeline hingga 8×, belah klip, hapus bagian dan lewati celah saat pratinjau. Hitung durasi dari bagian yang tersisa.
- [x] Tambah dan susun hingga 12 klip sesudah video utama. Atur rentang, transisi pudar, crop simetris, posisi, skala dan rotasi dengan keyframe awal dan akhir di Bingkai.
- [x] Tambahkan pemotongan langsung pada tepi blok di timeline hasil dan teks lintas klip.
- [x] Duplikasi video sebagai PiP dengan sumber bersama, transformasi independen dan audio dibisukan. Batasi pratinjau hingga dua PiP pada tahap ini.
- [ ] Uji ketepatan waktu PiP, gerak dan transisi pada perangkat dengan decoder terbatas.
- [x] Tambahkan, salin, hapus dan urutkan lapisan teks. Atur waktu tiap lapisan lewat timeline teks dan simpan di proyek.
- [x] Tambahkan audio sumber dan satu trek musik lokal dengan offset, volume, mute serta fade in dan fade out. Ekstraksi ke WAV dan waveform tersedia di build Android.
- [x] Tambahkan trek gambar.
- [x] Dukung lebih banyak trek musik (tahap 19).
- [x] Sediakan crop, posisi, skala, rotasi, transisi dasar dan keyframe dasar.
- [ ] Cocokkan komposisi pratinjau dengan hasil ekspor, termasuk saat beberapa video aktif.

### Tahap 12 · Ekspor latar belakang dan performa

- [x] Jalankan ekspor Android melalui layanan latar depan dengan progres dan pembatalan di notifikasi. Sediakan pilihan ekspor ulang dari awal di Beranda jika proses terputus.
- [x] Lepas tampilan pratinjau saat ekspor, batasi buffer pemutar tambahan ke 4 MiB dan batasi FPS tanpa menahan tekstur GPU tambahan.
- [x] Uji build debug di OPPO CPH2387 dengan demo Senja, dua klip, teks, PiP bertiming, zoom dan nada buatan. Ekspor dilanjutkan di latar belakang. MP4 9 detik berisi video H.264 1080 × 1920 dan audio AAC stereo 44,1 kHz. Periksa frame, jeda awal dan perubahan volume.
- [ ] Uji pemulihan setelah penghentian paksa, pembatalan dari notifikasi, dua PiP bersamaan dan tekanan memori saat video panjang di build rilis.

### Tahap 13 · Timeline multisumber dan gambar

- [x] Sinkronkan penggaris hasil, video, PiP, gambar, teks dan audio dengan waktu hasil setelah potongan dan klip tambahan.
- [x] Ketuk jalur untuk mengedit, geser klip tambahan untuk menyusun urutan dan geser lapisan untuk memindahkan waktu. Simpan satu perubahan per gestur untuk urungkan dan ulangi.
- [x] Tambahkan hingga enam gambar dengan transparansi, waktu tampil, posisi, ukuran, rotasi dan urutan. Kelola referensi salinan privat saat proyek diduplikasi dan dihapus.
- [x] Uji geser logo transparan di OPPO CPH2387. Pada MP4 Senja 1080 × 1920, 24 fps, interval 2,025–5,025 detik menampilkan logo mulai frame 49 hingga 120 (indeks mulai nol).
- [x] Uji geser kedua, urungkan, simpan otomatis dan buka ulang proyek Senja di Metro mode debug. Hindari render ulang saat posisi pemutar tidak berubah.
- [ ] Uji pemilih galeri pada foto besar, orientasi EXIF, enam gambar aktif dan interaksi dengan dua PiP di build rilis.

### Tahap 14 · Trim dan teks lintas klip

- [x] Pangkas bagian video utama, klip tambahan, PiP, gambar, teks dan musik melalui tepi blok. Pertahankan satu langkah urungkan per geseran.
- [x] Tambahkan zoom 1×–16× dengan dua jari atau tombol, geser tampilan dan aktifkan atau matikan magnet.
- [x] Gunakan waktu hasil untuk teks baru dan waktu teks yang diedit. Pertahankan waktu sumber untuk teks lama yang belum diubah.
- [x] Uji trim gambar, urungkan dan zoom di OPPO CPH2387. Magnet menangkap tepi gambar pada 5,025 detik dan posisi putar tetap saat zoom dua jari dari 2,7× ke 7,1×. Verifikasi ekspor dua klip Senja 1080p dengan teks melintasi sambungan detik ketiga dan audio AAC yang dipangkas.
- [x] Telusuri dan perbaiki selisih durasi hasil Senja 5,95 detik dari target 6 detik.
- [ ] Bandingkan dengan sumber lain dan uji sinkronisasi audio asli pada video panjang.

### Tahap 15 · Performa editor dan durasi ekspor

- [x] Tetapkan waktu akhir trek video berdasarkan jumlah durasi potongan yang dipertahankan. Uji perhitungan untuk potongan lintas klip, akhir di antara dua frame dan durasi satu jam.
- [x] Periksa metadata MP4 di OPPO CPH2387, Android 14, RAM 4 GB, build debug. Hasil dua klip 1080p berubah dari 5.954,5 ms ke 6.000 ms. Potongan 293.180–299.417 ms dari sumber lima menit menghasilkan MP4 720p sepanjang 6.237 ms.
- [x] Pisahkan pembaruan penanda waktu dari strip thumbnail, blok, teks dan tombol statis. Aktifkan pembaruan pratinjau sesuai kebutuhan keyframe, transisi, PiP, gambar dan audio.
- [x] Putar Senja berulang 5 menit pada 24 fps dengan 12 teks bergantian hingga selesai, lalu kembali ke 02:30,000 dan periksa teks yang aktif. Dalam sampel 9 detik, React Profiler mencatat 13 pembaruan sebelum optimasi dan 54–60 sesudahnya. PSS proses debug sesudah optimasi berkisar 493–534 MiB pada sampel yang diambil. Angka ini bukan pengukuran FPS video atau memori puncak.

### Tahap 16 · Kecepatan dan keyframe (§6.1.2)

- [x] Simpan kecepatan 0,5× hingga 2× pada video utama dan masing-masing klip tambahan. Sesuaikan waktu potong, teks sumber, audio sumber, durasi proyek dan ekspor.
- [x] Tambahkan kurva tiga titik dengan maksimal 16 langkah kecepatan yang sama di pratinjau dan ekspor.
- [x] Tambahkan keyframe di antara awal dan akhir untuk posisi, skala, rotasi dan opasitas dengan interpolasi linear, termasuk pada PiP.
- [x] Uji pada OPPO CPH2387 dengan Senja dan nada uji. Durasi MP4 720p dari header film adalah 5.000 ms (2× lalu 0,5×) dan 5.524 ms (kurva 0,5× → 2× → 0,5×). Trek AAC lebih panjang sekitar 16 ms dan 2 ms. Periksa teks dan gerak pada sampel frame. Pratinjau kurva mencapai akhir dua kali setelah mengaktifkan pemertahanan nada audio.


### Tahap 17 · Filter dan koreksi warna

- [x] Terapkan lima preset dan mode Asli, intensitas 0–100% serta delapan kontrol warna pada video utama, klip tambahan dan PiP. Simpan pilihan per video dengan dukungan undo/redo.
- [x] Uji pratinjau dan ekspor pada OPPO CPH2387. Bandingkan frame awal Senja dengan preset Mono 100% serta Hangat 80% bersama delapan koreksi manual. Kedua MP4 720p berdurasi 3.000 ms. Sampel menunjukkan sedikit perbedaan warna antara layar dan MP4.
- [ ] Uji pendekatan linear pada Android 12 atau lebih lama, video HDR dan kombinasi beberapa klip dengan PiP pada perangkat lain.

### Tahap 18 · Penyuntingan lanjutan sesuai §6.1.2

- [x] Tahap 18A — masker lingkaran, persegi dan oval dengan ukuran 20–100% per PiP. Tambahkan Normal, Multiply, Screen, Overlay dan Difference.
- [x] Bandingkan pratinjau OPPO CPH2387 dan dua MP4 Senja 720p berdurasi tiga detik. Uji lingkaran dengan Multiply, lalu oval berotasi dengan Screen dan persegi bertumpuk dengan Difference.
- [ ] Uji Overlay di perangkat, sumber berbeda, dua PiP pada 1080p dan perubahan opasitas selama animasi.
- [x] Tahap 18B — deteksi ketukan lokal pada trek tambahan, penanda dan magnet di timeline hasil, pembagian video utama tiap 1/2/4 ketukan serta penyelarasan sambungan multiklip.
- [x] Uji pada OPPO CPH2387 dengan 12 klik sintetis 120 BPM selama 6 detik. Semua klik terdeteksi. MP4 720p berdurasi 5,5 detik menampilkan perubahan gambar pada 2,000 dan 4,000 detik. Klik AAC terukur sekitar 10 ms setelah masing-masing sambungan.
- [ ] Uji akurasi deteksi pada musik dengan dinamika dan tempo yang bervariasi.
- [x] Tahap 18C — chroma key per PiP dengan tiga preset, warna HEX, toleransi dan kelembutan tepi.
- [x] Tahap 18D — pemisahan orang dari latar PiP menggunakan model ML Kit lokal pada pratinjau dan ekspor.
- [x] Uji gabungan di OPPO CPH2387 setelah kedua fitur terpasang. Periksa pratinjau dan sampel frame dari dua MP4 Senja 720p 24 fps, masing-masing tiga detik. Gunakan objek bergerak dengan layar hijau untuk 18C dan potret statis untuk 18D.
- [ ] Uji subjek bergerak, detail rambut, dua PiP sekaligus, pratinjau Android 12 ke bawah dan ekspor panjang 1080p.
- [x] Tahap 18E — pelacakan gerak untuk mempertahankan posisi titik pilihan pada pratinjau dan ekspor.
- [x] Tahap 18F — stabilisasi gerakan horizontal dan vertikal pada pratinjau dan ekspor.
- [x] Uji gabungan di OPPO CPH2387 dengan dua video sintetis Senja, masing-masing 3 detik pada 720p 24 fps. Pada 72 frame per video yang diukur di 288 × 512, simpangan RMS penanda terhadap posisi rata-ratanya turun dari 22,76 ke 0,75 px untuk pelacakan dan dari 7,16 ke 2,23 px untuk stabilisasi.
- [ ] Uji rekaman nyata dengan pan, rotasi, target terhalang dan ekspor 1080p. Evaluasi perluasan batas analisis 30 detik.

### Tahap 19 · Audio multitrack dan narasi

- [x] 19A — sediakan enam trek tambahan untuk musik dan narasi. Pertahankan proyek satu trek dan referensi berkas yang digunakan bersama.
- [x] 19B — pilih, geser, pangkas, ganti dan hapus setiap trek secara terpisah. Atur volume, bisu, fade in/out dan Beat Sync per trek.
- [x] 19C — rekam narasi lokal di posisi kursor dengan izin mikrofon saat diminta. Batalkan rekaman saat aplikasi masuk latar belakang.
- [x] 19D — kurangi musik dan suara video ke 30% selama rentang narasi aktif. Gunakan transisi turun 150 ms dan pulih 300 ms.
- [x] 19E — terapkan perhitungan volume dan waktu hasil pada pratinjau dan ekspor Android.
- [x] Uji OPPO CPH2387 dengan tiga trek nada sintetis. Jumlah trek aktif saat pratinjau naik dari satu ke tiga lalu kembali ke nol. Pada dua MP4 Senja 720p 24 fps berdurasi empat detik, amplitudo musik pada 1,8 detik turun dari 0,1408 ke 0,0421 dan dari 0,0703 ke 0,0211 saat ducking aktif. Narasi tetap 0,1054. Rekaman mikrofon terpisah terbaca 2.809 ms dan dihapus.
- [ ] Uji enam trek serentak dengan audio sumber, video panjang, seek berulang, pembatalan rekaman saat pindah aplikasi dan pengukuran selisih waktu pratinjau terhadap ekspor. Periksa akhir AAC yang terdekode sekitar 42 ms lebih pendek pada kedua sampel.

### Optimasi setelah fitur editor lebih lengkap

- [ ] Ulangi pengukuran 24J di sambungan antarklip dan pada sumber dengan laju bingkai variabel. Akhir potongan tunggal sudah diverifikasi.
- [ ] Ukur penggunaan RAM dan kelancaran editor pada perangkat 4 GB dengan beberapa lapisan aktif, lalu optimalkan berdasarkan hasil pengukuran.
- [ ] Uji sinkronisasi audio asli pada video panjang setelah perubahan kecepatan dan pergantian klip.

## Fase 4 · AI opsional

### Tahap 20A · Kunci API pribadi dan koneksi

- [x] Tawarkan OpenRouter, Groq, Google Gemini dan OpenAI di Pengaturan. Bedakan status kunci lokal dan hasil verifikasi koneksi dalam sesi.
- [x] Tandai rekomendasi sesuai tugas dan tampilkan alasannya. Verifikasi kedua tag di OPPO CPH2387 dengan mode Ikuti sistem · Gelap setelah sinkronisasi konfigurasi Expo ke Android.
- [x] Masukkan kunci melalui dialog Android yang dilindungi dari tangkapan layar. Sediakan penggantian dan penghapusan tanpa fitur membaca kembali kunci di UI atau JavaScript.
- [x] Enkripsi kunci API dengan AES-256-GCM. Gunakan kunci enkripsi non-ekspor per penyedia dari Android Keystore. Simpan hasil enkripsi di direktori privat di luar cadangan.
- [x] Uji koneksi melalui HTTPS langsung ke endpoint tetap penyedia terpilih. Blokir pengalihan dan kembalikan hanya status ke UI. Jangan teruskan kunci API mentah ke server Ngeklip, Supabase, analitik, log, laporan crash, proyek atau templat.
- [x] Uji di OPPO CPH2387 dengan kunci dummy OpenRouter. Periksa penyimpanan, buka ulang aplikasi, penggantian, penolakan kunci dan penghapusan. Nilai dummy tidak ditemukan sebagai teks biasa di berkas terenkripsi.
- [x] Uji penolakan kunci dummy di Groq, Google Gemini dan OpenAI. Setelah dihapus, keempat penyedia kembali ke status Belum diatur dan berkas kredensial uji tidak tersisa.
- [ ] Uji autentikasi berhasil dengan akun uji yang diizinkan dan izin terbatas. Uji pemulihan saat kunci Keystore tidak tersedia dan audit lalu lintas serta penyimpanan build rilis.

### Tahap 20A · Penyedia kustom

- [x] Daftarkan beberapa layanan kompatibel OpenAI dengan nama dan Base URL HTTPS. Simpan metadata lokal terpisah dari kunci terenkripsi.
- [x] Konfirmasi tujuan sebelum mengirim kunci Bearer ke daftar model. Pisahkan kunci per alamat dan dari semua penyedia bawaan. Sediakan hapus kunci dan hapus penyedia.
- [x] Uji di OPPO CPH2387 dengan alamat OpenAI sebagai penyedia kustom. Kunci dummy ditolak, konfigurasi bawaan tidak berubah, dan penghapusan penyedia membersihkan berkas kunci uji.
- [ ] Verifikasi respons sukses layanan pihak ketiga. Bedakan akses daftar model publik dari autentikasi untuk pemrosesan.

### Tahap 20B · Katalog dan pemilihan model

- [x] 20B.1 — muat katalog OpenRouter sesuai akses akun per tugas dan katalog terautentikasi Groq, Gemini serta OpenAI. Tangani halaman Gemini dan batasi ukuran respons.
- [x] 20B.2 — pisahkan provider dan pilihan model transkripsi dari analisis momen. Jangan mengubah pilihan otomatis.
- [x] 20B.3 — saring berdasarkan kemampuan dan ID yang dikenali. Jelaskan alasan model yang belum dapat dipilih.
- [x] 20B.4 — tampilkan label Gratis, Berbayar, Tarif belum diketahui dan Direkomendasikan berdasarkan kemampuan dan tarif yang tersedia.
- [x] 20B.5 — cari nama atau ID, simulasikan biaya per permintaan dari durasi audio atau jumlah token masuk dan keluar.
- [x] 20B.6 — muat daftar model penyedia kustom kompatibel OpenAI setelah konfirmasi alamat. Gunakan kunci khusus alamat tersebut.
- [x] 20B.7 — simpan ID model dan penyedia per tugas di perangkat. Tangani penolakan, gangguan jaringan, batas kuota dan model yang hilang. Hapus pilihan terkait ketika kunci atau penyedia dihapus.
- [x] Uji katalog publik pada OPPO CPH2387 tanpa kunci atau pengiriman media. Saat pengujian, filter analisis menampilkan 482 dari 491 model dan filter transkripsi bertiming menampilkan 26 dari 40 model.
- [ ] Uji katalog terautentikasi dengan akun uji berizin dan ukur kemampuan nyata model yang dipilih saat pemrosesan tersedia.

- [x] Dahulukan model sesuai tugas yang bertarif nol dan tambahkan filter Gratis. Baca harga katalog OpenCode, OpenRouter dan penyedia kustom. Pisahkan kuota akun dari tarif model.
- [x] Tambahkan NVIDIA NIM dan dukungan analisis teks Nemotron. Periksa katalog publik ketiga penyedia tanpa kunci atau media pribadi.
- [x] Muat hanya katalog akun OpenRouter dan workspace OpenCode dengan kunci tersimpan. Bedakan Go serta koneksi workspace yang memiliki ID model sama.
- [x] Dahulukan tarif nol, periksa kembali sebelum mengirim, pisahkan pesan 402 transkripsi dan analisis. Cari lintas tarif dan tampilkan Router & Fusion.
- [x] Dukung Chat Completions, Responses, Messages dan Gemini untuk analisis sesuai protokol model. Uji respons simulasi dan validasi jalur.
- [ ] Uji akses workspace asli, izin Models → Read, pembatasan akun serta hasil analisis Fusion dengan persetujuan pemilik akun.
- [ ] Ukur kualitas hasil JSON dan pemilihan momen bahasa Indonesia dengan akun uji yang diizinkan.

### Tahap 20C · Transkripsi otomatis

- [x] Sediakan Whisper Large V3 Q5, Small dan Tiny, progres unduhan yang dapat dilanjutkan, verifikasi model dan pratinjau sebelum mengganti transkrip.
- [ ] Tinjau akurasi kata Whisper Large lokal. Pengguna melaporkan beberapa kata hasil transkripsi masih berbeda dari ucapan asli. Bandingkan hasil dengan transkrip acuan dari klip yang sama.
- [ ] Bandingkan ketepatan kata bahasa Indonesia dengan acuan manual dan ukur penggunaan RAM Large V3 pada HP kelas menengah.

- [x] Tambahkan mode lokal Whisper Tiny dan pilihan bahasa Indonesia atau deteksi otomatis.
- [x] Uji lewat UI OPPO CPH2387. Whisper Tiny memproses audio asli 49,839 detik dalam tiga bagian dan menyimpan 27 segmen tanpa tumpang tindih. Berkas WAV sementara terhapus. Uji online Nemotron Free memakai suara sintetis 16,613 detik dan menghasilkan enam segmen.
- [x] Tambahkan Auto Free untuk audio dengan persetujuan tujuan, prioritas model terakhir yang berhasil dan pemulihan per bagian selama sesi.
- [x] Bedakan respons terpotong, teks kosong, format jawaban dan kesalahan waktu. Uji pembacaan beberapa format waktu dalam respons chat audio.

- [x] Ekstrak audio asli MP4 lokal di Android per bagian hingga 60 detik, mengikuti rentang utama dan klip tambahan. Jangan sertakan video, musik tambahan, PiP atau rekaman terpisah.
- [x] Periksa ulang model sebelum meminta persetujuan. Tampilkan alamat tujuan, durasi, jumlah bagian, peringatan untuk sumber bisu, tarif bila tersedia dan penerusan audio oleh OpenRouter.
- [x] Sediakan permintaan transkripsi dengan kunci lokal untuk Groq, OpenAI, OpenRouter, Gemini Transcribe 1 dan layanan kompatibel. Hentikan pengulangan otomatis HTTP 429, tolak pengalihan dan sediakan pembatalan.
- [x] Validasi waktu per kata atau segmen, sesuaikan dengan timeline dan kecepatan, simpan transkrip beserta asal model di proyek dan sediakan navigasi melalui teks. Tandai perubahan timeline.
- [x] Uji lokal di OPPO CPH2387 menggunakan MP4 sintetis 68 detik, 64 detik terpilih, tiga bagian dan kecepatan 2×. Respons simulasi ketiga mengarah ke 31.060 ms. Uji pembatalan sebelum dan sesudah persetujuan, tanpa mengunggah audio.
- [x] Periksa katalog publik OpenCode Console lewat Base URL kompatibel OpenAI. Whisper Large v3 Turbo tercantum dengan dukungan WAV.
- [x] Urutkan berdasarkan tarif nol dan kemampuan tugas, termasuk model multimodal. Bedakan kuota gratis, langganan dan tarif berbayar.
- [x] Tambahkan chat audio untuk editor dan YouTube. Validasi waktu per frasa dan uji respons simulasi, termasuk penolakan tarif berubah serta jalur NIM, OpenRouter dan OpenCode.
- [ ] Ukur akurasi bahasa Indonesia dan sinkronisasi chat audio dengan audio sintetis pada workspace yang diizinkan.
- [ ] Verifikasi pengiriman dengan akun uji berizin dan rekaman ucapan. Periksa biaya aktual, batas antarbagian, timestamp, kondisi jaringan serta respons layanan kustom termasuk OpenCode.

- [x] Rekomendasikan OpenCode Console untuk transkripsi Whisper dan pertahankan kunci dari alamat kustom yang sama.

### Tahap 20D · Auto Caption

- [x] Buat subtitle secara lokal dari transkrip dengan waktu tervalidasi. Pisahkan dari lapisan teks manual dan simpan bersama proyek.
- [x] Sediakan koreksi teks, navigasi, batas waktu per frasa dan gaya bersama. Pertahankan transkrip asli.
- [x] Sinkronkan pratinjau dan ekspor Android. Cegah ekspor subtitle kedaluwarsa setelah perubahan potongan atau kecepatan.
- [x] Uji OPPO CPH2387 dengan transkrip simulasi dan Senja 720p 24 fps. Periksa dua frasa, perpindahan ke 2,2 detik dan jeda kosong pada MP4.

### Tahap 20E · Analisis momen

- [x] Integrasikan analisis momen melalui model teks pilihan pengguna. Validasi ulang kemampuan dan harga sebelum pemrosesan.
- [x] Bedakan waktu per segmen, waktu per kata dan analisis teks. Tolak teks tanpa waktu untuk rekomendasi klip.
- [x] Sebelum pemrosesan, tampilkan data yang dikirim dan tujuannya, termasuk kemungkinan penerusan ke penyedia model lewat OpenRouter. Minta persetujuan untuk audio maupun transkrip. Jangan ganti penyedia otomatis tanpa izin.
- [x] Nilai momen dari transkrip bertiming dan tampilkan kandidat untuk ditinjau.
- [x] Validasi rentang berdasarkan nomor frasa, urutkan skor dan singkirkan hasil yang sangat bertumpuk. Simulasikan respons tidak valid dan pemetaan status HTTP 401, 429 dan 503.
- [x] Simpan sumber model dan pilihan pengguna bersama transkrip. Pertahankan hasil lama jika analisis gagal atau dibatalkan.
- [x] Uji lokal di OPPO CPH2387 dengan dua frasa simulasi. Verifikasi batal, izin, satu permintaan, penandaan dan navigasi batas waktu.

### Tahap 20F · Pembuatan klip

- [x] Buat satu proyek per momen yang ditandai atau seluruh rekomendasi tanpa mengubah proyek sumber. Simpan satu kelompok secara atomik di SQLite.
- [x] Petakan potongan, klip tambahan, kecepatan, keyframe, teks, gambar, PiP, audio, transkrip dan subtitle ke waktu baru.
- [x] Periksa referensi media sebelum membersihkan sumber sementara atau menghapus proyek.
- [x] Uji simulasi OPPO CPH2387 di SQLite dalam memori. Buka kedua hasil Senja di editor, periksa subtitle, durasi 1,5 dan 1,9 detik serta keutuhan proyek sumber.

### Verifikasi lanjutan fase 4

- [x] Uji terpadu OPPO CPH2387 dari respons simulasi transkripsi dan analisis sampai Auto Caption, klip SQLite dan MP4 Senja 720 × 1280. Rentang 1,00–3,70 detik menghasilkan 2,70 detik dengan dua subtitle dan jeda. Salinan sumber sementara dihapus.

- [ ] Verifikasi penyedia dengan kunci aktif dan data uji yang disetujui, termasuk kegagalan layanan serta batas penggunaan.
- [ ] Pastikan alur lokal dari impor hingga ekspor tetap berjalan tanpa internet, akun komunitas atau kunci AI.

## Fase 5 · Komunitas dan templat

- [ ] Kurasi [pustaka kreator](docs/PUSTAKA-KREATOR.md) untuk musik, SFX, grafis, font dan templat. Periksa hak distribusi di aplikasi dan hak publikasi video pengguna per aset.
- [x] Sediakan tab Myinstants terpisah dengan pencarian lokal, penanda asal dan impor manual berizin.
- [ ] Ajukan akses API Myinstants saat beta tertutup dan verifikasi izin penggunaan audio sebelum integrasi katalog daring.
- [ ] Uji pratinjau, pengunduhan sesuai kebutuhan, penggunaan offline, penyimpanan bukti lisensi dan pemulihan proyek jika aset ditarik.

- [ ] Siapkan Supabase Auth, profil, PostgreSQL, Storage, Edge Functions dan RLS sesuai §9–11.
- [ ] Buat templat JSON berversi, preset lokal, impor, ekspor dan validasi ketat.
- [ ] Tambahkan publikasi, versi, moderasi, pencarian, unduhan templat yang disetujui, suka dan laporan.
- [ ] Uji penolakan JSON berbahaya dan akses tulis lintas pengguna.
- [ ] Sediakan penghapusan akun dan data komunitas. Pastikan video pengguna tidak otomatis diunggah.

## Fase 6 · Monetisasi dan rilis

- [ ] **Push promo · Setelah UI-06.** Siapkan kanal Android khusus promo dan pengiriman hanya ke perangkat yang menyetujui. Hentikan pengiriman saat pengguna menonaktifkan promo. Batasi frekuensi, cegah duplikasi dan arahkan ketukan ke halaman penawaran yang masih berlaku.
- [ ] Uji dengan perangkat internal sebelum peluncuran. Periksa izin ditolak, berhenti berlangganan, promo kedaluwarsa dan progres ekspor saat promo dinonaktifkan.

- [x] Catat [keputusan monetisasi, identitas Nova dan opsi harga](docs/MONETISASI.md). Harga dan fitur eksklusif masih berupa usulan.
- [ ] Sediakan kesempatan iklan setelah ekspor Clipper berhasil sesuai batas jaringan. Pertahankan render lokal tanpa batas dan tanpa watermark. Uji kegagalan iklan, mode offline, ekspor batch dan latar belakang.
- [ ] Implementasikan keanggotaan ✦ Nova bebas iklan, termasuk verifikasi dan pemulihan akses.

- [ ] Integrasikan iklan berhadiah. Validasi callback dan uji agar hadiah hanya diberikan sekali.
- [ ] Implementasikan pembelian supporter satu kali, verifikasi server, pemulihan dan sinkronisasi hak akses.
- [ ] Tambahkan pemantauan crash dan audit log agar bebas dari kunci, token, URL bertanda tangan dan metadata sensitif.
- [ ] Siapkan kebijakan privasi, pemberitahuan izin sumber, hak cipta dan pengungkapan penggunaan data.
- [ ] Tinjau kepatuhan Google Play, jalankan pengujian internal dan tertutup, lalu buat Android App Bundle rilis.

## Integrasi YouTube VOD · §21

- [x] Buat parser URL, adapter penyedia, metadata yang diizinkan, pemilih rentang dan tes dengan penyedia simulasi.
- [x] Minta pengguna memilih waktu sebelum pengambilan media. Jelaskan jika sumber atau kemampuan penyedia tidak tersedia.
- [x] Simpan ID dan tautan standar di proyek lokal. Uji OPPO CPH2387 dengan metadata publik YouTube, lalu gunakan dua rentang Senja lokal untuk memeriksa editor dan SQLite sementara (3,00 detik).
- [x] 21B · Gunakan yt-dlp dan FFmpeg untuk mengambil rentang publik langsung dari HP, dengan konfirmasi pengguna, pembatalan dan validasi durasi.
- [x] Uji parameter waktu, batas 5 menit, pembersihan hasil parsial dan penyusunan beberapa klip sebagai sumber lokal dengan respons simulasi.
- [x] Uji langsung OPPO CPH2387 memakai yt-dlp 2026.12.12 tanpa cookie pada Big Buck Bunny dari Blender. Permintaan 00:30–00:33 menghasilkan MP4 3.021 ms (1.172.946 byte). File uji dihapus. Pengambilan awal melebihi satu menit.
- [x] 21C · Aplikasi menerima tautan, meminta pernyataan izin klip dan pengiriman data, lalu mentranskripsi audio sementara dan menganalisis momen. Impor hasil terpilih sebagai proyek terpisah dengan subtitle yang bisa diedit.
- [x] Uji simulasi OPPO CPH2387 dengan aset Senja dan SQLite sementara. Sebelum persetujuan tercatat nol panggilan simulasi dan nol proyek. Setelah impor, satu proyek berdurasi 1.900 ms memuat subtitle serta skor 91.
- [ ] Uji gabungan audio dari YouTube, dua model nyata dan pemutaran hasil impor dengan sumber serta akun yang diizinkan.
- [x] 21D · Aktifkan pengambilan rentang manual dan analisis AI di build Android debug dan rilis tanpa server Ngeklip. Pengguna menyatakan izin untuk setiap sumber. Kunci AI tetap di perangkat.
- [x] Verifikasi APK rilis ARM64 lokal dengan tanda tangan debug. Checksum yt-dlp sesuai versi yang dikunci, Python dan FFmpeg tersedia, dan ekstraksi pustaka native aktif.
- [ ] Uji kuota, batas permintaan dan pembersihan otomatis setelah kegagalan di APK rilis.

- [x] Bedakan batas penyedia, kapasitas bersama dan kuota akun saat HTTP 429 jika penyedia memberi rincian. Tampilkan tahap serta waktu tunggu untuk melanjutkan analisis YouTube. Jangan simpan isi respons error.
- [x] Uji satu permintaan sintetis di OPPO CPH2387 melalui Intellect 4 Free. OpenRouter melaporkan pembatasan kapasitas bersama penyedia model.

## Analisis momen · Cadangan model gratis

- [x] YouTube mendukung durasi dan jumlah otomatis, pencarian topik dan target awal 30 detik.
- [x] Permintaan lebih pendek dan pemeriksaan indeks per momen sebelum keputusan memakai cadangan.
- [x] Uji model memakai contoh sintetis 15 detik dan memeriksa waktu momen. Saring model khusus terjemahan, kalibrasi, moderasi dan pemanggilan alat.
- [x] Uji melalui layar YouTube di HP dengan target 30 detik dan jumlah Auto. Cadangan Nemotron sekeluarga berjalan, tetapi belum menghasilkan momen valid.
- [x] Pilihan lintas penyedia dengan persetujuan per analisis, verifikasi ulang tarif dan atribusi penyedia per momen.
- [x] Uji di HP dengan caption YouTube selama 10 menit. OpenRouter beralih otomatis ke OpenCode saat kapasitas penuh. OpenCode kemudian mengembalikan 429 tanpa rincian.
- [ ] Verifikasi hasil momen valid dari cadangan lintas penyedia dengan caption video nyata.
- [x] Pilihan Mati, Sekeluarga dan Lintas keluarga sebelum persetujuan YouTube dan editor.
- [x] Batasi cadangan ke dua model teks gratis pada koneksi yang sama. Pertahankan bagian sukses saat beralih.
- [x] Uji model dengan teks contoh, prioritaskan model yang berhasil dan tandai BYOK bila terkonfirmasi.
- [x] Uji simulasi kapasitas penuh, batas akun, pembatalan, tarif dan atribusi hasil.
- [x] Verifikasi di HP dengan teks sintetis melalui modul analisis. Intellect 4 Free mendapat 429 kapasitas bersama, lalu GLM Latest Free menghasilkan satu momen dengan waktu valid dalam mode Lintas keluarga.

## Analisis YouTube · Caption dan Most Replayed

- [x] Analisis seluruh caption, termasuk video lebih dari satu jam. Batas pengambilan audio terpisah.
- [x] Mode Sorotan memilih kandidat sepanjang video di perangkat, lalu AI mengurutkan dan memberi judul, alasan dan skor.
- [x] Ganti model dalam sesi tanpa menimpa pilihan utama. Pertahankan model yang berhasil dan lanjutkan dari bagian gagal dengan persetujuan.
- [x] Cari rekomendasi dan urutkan menurut skor, waktu, durasi atau pilihan tanpa mengubah kaitan ke klip sumber.
- [x] Verifikasi melalui UI HP dengan video 1 jam 29 menit 37 detik. Mode Sorotan memproses 2.660 baris caption dan 100 titik putar ulang di perangkat. GLM 5.3 Flash menyelesaikan tiga bagian tanpa pergantian model dan menghasilkan enam rekomendasi bertiming.
- [x] Uji gangguan jaringan simulasi di bagian kedua, lanjutkan pencarian momen dengan model berbeda tanpa mengambil ulang caption atau mengirim ulang bagian pertama.

- [x] A · Dahulukan caption bertiming untuk penentuan momen. Minta izin terpisah sebelum beralih ke audio. Subtitle editor hanya memakai transkrip Ngeklip.
- [x] B · Pilih rentang dan pertahankan waktu sumber untuk pratinjau serta impor. Transkripsi audio dibatasi satu jam.
- [x] C · Tampilkan grafik dan puncak relatif Most Replayed jika tersedia.
- [x] D · Sertakan minat putar ulang per frasa sebagai petunjuk sekunder. Tetap analisis teks jika data tidak ada.
- [x] Uji fixture lokal yt-dlp, batas rentang, penggunaan ulang transkrip, dan impor tanpa menyimpan caption YouTube ke trek subtitle.
- [ ] Verifikasi di HP dengan video publik berizin dan model asli. Periksa ketersediaan caption, sinkronisasi rentang serta grafik.

## Tahap 22 · Pilihan dan pratinjau klip AI YouTube

- [x] Auto Free untuk analisis YouTube dengan katalog langsung OpenRouter dan OpenCode. Periksa harga dan izin penyedia, pertahankan model yang berhasil dan jeda saat kuota habis.
- [x] Cegah analisis sebelum pemulihan kunci selesai, lewati entri katalog yang rusak dan jelaskan kegagalan tiap penyedia saat pemeriksaan Auto Free.
- [x] Tambahkan Cek caption tanpa AI, hentikan pengambilan saat trek valid ditemukan dan bedakan kegagalan Android dari batas YouTube. Uji lokal wZ2rybeozdg dengan parser Kotlin dan analisis simulasi mencapai tahap 4 dengan 2.660 baris.
- [x] Tambahkan pemulihan lokal pustaka Python dan FFmpeg dari APK dan kode YT01–YT07. Ekstraksi kedua arsip APK lulus uji lokal.
- [x] Pengguna mengonfirmasi modul YouTube sudah berfungsi di HP kedua dengan Android 16.
- [ ] Tes manual HP kedua tanpa ADB dan Metro. Periksa status kunci akun dan jalankan ulang analisis YouTube lewat Auto Free. Catat tahap terakhir dan pesan jika gagal.
- [x] Gunakan skema JSON jika didukung OpenRouter, pulihkan baris valid, bedakan batas keluaran, format jawaban dan nomor baris. Sediakan kandidat lokal saat respons gagal sesudah transkrip tersedia.
- [x] Uji lewat UI OPPO CPH2387 dengan 2.660 caption. Particle 1 Free menyelesaikan lima bagian dalam 121,234 detik waktu permintaan AI dan menghasilkan 14 rekomendasi dengan waktu valid. Perpindahan penyedia diuji lewat simulasi.

- [x] Gunakan Per bagian sebagai pilihan awal dengan cadangan sekeluarga. Pertahankan Sorotan dan Sekali kirim sebagai opsi manual. Verifikasi satu permintaan per model untuk 2.660 caption dari video 1 jam 29 menit 37 detik di OPPO CPH2387.
- [ ] Validasi hasil Sekali kirim untuk video panjang. Flint Free dan Particle Free di OpenRouter gagal validasi respons. Flint Free di OpenCode menerima 429. Bedakan respons terpotong, kesalahan format dan waktu yang tidak valid tanpa menyimpan isi respons.

- [x] Samakan pilihan durasi 15, 30 atau 60 detik dan batas 1, 3 atau 5 klip dengan panel analisis editor.
- [x] Tampilkan simulasi tarif sebelum persetujuan, progres per tahap serta estimasi dari durasi audio dan jumlah token saat tarif tersedia.
- [x] Lanjutkan analisis teks yang terputus dengan persetujuan ulang selama panel terbuka. Gunakan kembali transkrip dan bagian yang selesai jika pengaturan tetap sama.
- [x] Tampilkan skor, waktu, alasan, pilihan massal dan pratinjau video sebelum impor. Sejak 26B, gunakan sematan YouTube dan ambil file hanya saat impor.
- [x] Gunakan ulang informasi stream publik hingga 20 menit dan beralih ke pemotongan presisi jika potong cepat gagal validasi dua kali berturut-turut.
- [x] Simpan setiap proyek YouTube segera setelah klip siap. Pertahankan pilihan yang belum diimpor selama panel masih terbuka. Uji pengulangan impor tanpa mengunduh ulang klip yang siap.
- [x] Uji modul di OPPO CPH2387 dengan enam rekomendasi lama dari video yang sama. Pada versi sebelum 26B, dua file pratinjau dipakai kembali dan enam proyek tersimpan. Total pengambilan 421,42 detik sebelum penambahan aturan melewati potong cepat. Analisis baru OpenCode terkena 429.
- [ ] Verifikasi pemutaran, pemulihan jaringan, biaya dan waktu setelah aturan pemotongan presisi aktif di HP.

## Tahap 23 · Editor kreatif

- [x] Kelompokkan alat menjadi Klip, Visual, Teks, Audio dan AI. Sediakan pintasan Timeline untuk menutup deretan subalat tanpa keluar dari editor.
- [x] Tampilkan menu Transkrip hanya di grup Teks pada editor. Pisahkan Teks Manual, Transkrip, Subtitle dan Animasi.
- [x] Sediakan pilihan langsung Whisper Lokal dan Groq (Large V3 atau V3 Turbo). Pertahankan Auto Free dan Manual beserta persetujuan tujuan pengiriman audio.
- [x] Tambahkan segmen subtitle yang dapat digeser dan dipangkas ke timeline multitrack, ikon pemilih trek, zoom adaptif dan garis bantu magnet.
- [x] Sediakan galeri delapan preset subtitle dengan contoh kalimat proyek, putar ulang dan penerapan ke seluruh trek.
- [x] Tampilkan maksimal empat subalat sesuai lapisan yang dipilih. Pisahkan kendali klip, PiP, gaya teks, waktu audio dan Beat Sync.
- [ ] Periksa keterbacaan di layar kecil, respons saat keyboard muncul, ketepatan posisi gulir dan pergantian lapisan di HP.
- [x] 23A · Tambahkan 12 animasi subtitle ke pratinjau dan ekspor Android, termasuk karaoke, sorotan kata, gerak saat masuk dan keluar, neon serta ketukan audio.
- [x] Sediakan tiga kombinasi gaya, durasi, intensitas, kurva gerak dan warna aksen sesuai efek. Simpan hingga 30 preset pribadi di perangkat tanpa isi subtitle.
- [x] Uji perhitungan waktu kata, frasa pendek, gerak mundur, emoji, ketukan yang digeser serta proyek lama tanpa animasi.
- [ ] Bandingkan animasi pratinjau dengan hasil MP4 di HP, termasuk perpindahan klip, keterbacaan dan kelancaran pada perangkat kelas menengah.
- [x] 23B · Tambahkan delapan preset, durasi 0,1–2 detik, pintasan untuk sambungan hasil belah dan klip tambahan, serta penerapan ke semua sambungan.
- [x] 23B · Uji penyimpanan, urungkan dan ulangi, batas waktu, pemindahan klip, kecepatan dan pengelompokan pintasan ketika timeline padat di JavaScript.
- [ ] 23B · Jalankan tes Kotlin dan bandingkan pratinjau dengan ekspor MP4 setelah build Android berikutnya, termasuk klip pendek, PiP, pemutaran berturut-turut dan video dengan perubahan kecepatan.
- [x] 23C · Implementasi 17 preset efek video, intensitas, urutan, trek waktu, pratinjau Android 13+ dan ekspor MP4. Tes logika proyek dan timeline lulus.
- [x] Build gabungan hingga 23H lulus typecheck, 257 tes JavaScript dan 119 tes Kotlin. APK uji arm64 memuat bundle lokal dan tanda tangannya terverifikasi.
- [ ] Bandingkan pratinjau dan MP4 di HP untuk efek bertumpuk, batas waktu, dan sambungan klip.
- [x] 23D · Animasi masuk, keluar dan berulang untuk video, PiP, gambar dan teks manual. Durasi dan intensitas per fase.
- [x] 23E · Katalog contoh pada poster Senja, favorit lokal, urutan dan salin preset serta intensitas antarblok tanpa mengubah waktunya.
- [x] 23F · Lima efek audio per trek, dua tingkat peredam bising dan animasi mengikuti penanda ketukan.
- [ ] Uji di HP kesesuaian animasi dan campuran audio dengan MP4, terutama setelah seek, perubahan kecepatan dan pergantian klip.

### 23G · Atur setiap lapisan visual langsung di kanvas

- [x] Sediakan posisi, skala dan crop untuk video utama, klip tambahan, PiP, duplikat, gambar termasuk aset stiker PNG, dan teks manual. Pegangan sudut dan rotasi untuk video serta gambar. Tekan lama untuk crop teks.
- [x] Geser lapisan video atau gambar yang dipilih dengan satu jari untuk mengatur posisinya di pratinjau.
- [x] Cubit atau rentangkan dua jari untuk memperkecil atau memperbesar lapisan dengan pusat skala di antara kedua jari.
- [x] Tambahkan alat Crop visual untuk menarik sisi atau sudut area potong video dan gambar. Pertahankan kontrol crop simetris di Bingkai. Sediakan crop teks manual di panel Gaya.
- [x] Simpan perubahan per lapisan. Uji bahwa perubahan pada duplikat tidak memengaruhi lapisan asli meskipun sumber medianya sama.
- [ ] Uji di HP bahwa posisi, skala dan area potong tetap sesuai setelah urungkan, ulangi, buka ulang proyek dan ekspor.

### 23H · Dua lapisan otomatis untuk klip gaming dengan facecam

- [x] Deteksi lokal saat impor satu rentang MP4 lanskap dari galeri atau unduhan YouTube di Android 8.1+. Buka dua lapisan saat wajah kecil stabil di sudut dan adegan memenuhi kriteria gerakan dan detail.
- [x] Gunakan gameplay sebagai lapisan utama dan potongan area facecam sebagai PiP. Posisi, skala dan crop bisa diatur terpisah.
- [x] Gunakan satu file, audio utama saja, dan abaikan kandidat yang tumpang tindih dengan bagian tengah gameplay pada komposisi awal.
- [x] Pertahankan impor biasa jika tidak terdeteksi, dengan koreksi area facecam dan pilihan kembali ke satu lapisan.
- [ ] Uji facecam di berbagai sudut, gameplay tanpa facecam dan video non-gaming. Periksa sinkronisasi setelah proyek dibuka ulang dan diekspor.

### Referensi UI untuk tahap 23 · ClearCut

Tinjauan [ClearCut, revisi 997fdaa](https://github.com/SysAdminDoc/ClearCut/tree/997fdaa91bf94ca2a657f6ad064e73d80850ea26/app/src/main/java/com/novacut/editor) berdasarkan kode sumber. Urutan yang disarankan untuk Ngeklip berikut ini masih perlu diuji pada layar kecil.

1. **Kanvas dan lapisan** · Lengkapi 23G dengan pegangan sudut untuk skala, kontrol rotasi dan satu langkah urungkan untuk setiap gerakan yang selesai. Jika gestur dibatalkan, pulihkan posisi awal. Lihat `TransformOverlay.kt` dan `GestureUndoTransaction.kt`.
2. **Alat sesuai pilihan** · Pertahankan grup yang ada. Bedakan tindakan untuk proyek dan lapisan terpilih. Buka kisi alat tambahan jika diperlukan. Letakkan Transkrip di Teks sesuai rancangan Ngeklip. Lihat `ToolPanel.kt`.
3. **Subtitle** · Tampilkan contoh gaya memakai kalimat aktif. Tandai teks yang terlalu cepat, terlalu panjang atau bertumpang tindih dan sediakan pintasan ke waktunya. Akurasi ucapan perlu dinilai terpisah. Lihat `CaptionStyleGallery.kt` dan `CaptionQualityChecker.kt`.

## Tahap 24 · Editor dan pustaka kreator

- [x] 24A · Pintasan kontekstual sesuai blok timeline terpilih.
- [x] 24B · Fokus blok, zoom, navigasi penanda, magnet saat mencari waktu dan belah lapisan.
- [x] 24C · Pemeriksaan kecepatan baca, panjang dan potensi tumpang tindih, pintasan koreksi dan contoh kalimat aktif di galeri.
- [x] 24D · Auto Reframe lokal untuk memperkirakan pembicara melalui wajah dan gerak bibir.
- [x] 24E · Tata letak Gaming, Podcast dan Reaction dengan pilihan sisi otomatis atau terbalik.
- [x] 24F · Pustaka musik pribadi, efek suara bawaan, favorit dan impor Myinstants terpisah.
- [x] 24G · Stiker, emoji, GIF lokal berulang serta pustaka aset kreator.
- [x] 24H · Simpan dan terapkan template kombinasi multilapis lokal versi 2. Pertahankan kompatibilitas gaya versi 1.
- [x] Verifikasi gabungan 24A–24H. TypeScript, 279 tes JavaScript dan 122 tes Kotlin lulus. APK uji arm64 bertanda tangan dengan bundle lokal.
- [ ] Uji di HP dengan dua pembicara, GIF, suara lokal, belah blok dan template pada proyek berbeda durasi. Bandingkan pratinjau, buka ulang, ekspor MP4 dan kinerja.

### 24I · Template proyek lengkap

Tujuan kreator adalah menyimpan seluruh gaya dan susunan edit proyek untuk digunakan lagi dengan media lain. Pertahankan pilihan Gaya teks dan Kombinasi edit. Versi 2 sudah menyalin sejumlah gaya, tetapi membutuhkan lapisan tujuan yang sesuai.

- [x] 24I-A · Simpan proyek sebagai template versi 3 dari ikon lapisan di editor. Tampilkan jenis, durasi, jumlah klip dan kebutuhan media. Versi 1 dan 2 tetap tersedia.
- [x] 24I-B · Simpan urutan klip, potongan, kecepatan, kurva, transisi dan hubungan antarvideo yang memakai sumber sama. Sesuaikan waktu jika pengganti lebih pendek.
- [x] 24I-C · Simpan transformasi, crop, warna, keyframe, lintasan kamera, PiP, facecam, masker, blend dan gambar. Lintasan lama dipakai tanpa melacak ulang subjek.
- [x] 24I-D · Pertahankan animasi, waktu teks, efek dan gaya subtitle tanpa transkrip. Teks manual selain contoh perlu persetujuan.
- [x] 24I-E · Simpan campuran audio, trim, volume, fade, efek per trek dan ducking. Terapkan template sebagai proyek baru dari satu video atau dari media proyek lain secara berurutan.
- [x] 24I-F · Pilih dan ganti media per sumber, periksa kecocokan durasi dan tampilkan lapisan yang perlu disesuaikan sebelum membuat proyek.
- [x] 24I-G · Pratinjau bergerak tanpa suara dengan Senja dan logo contoh atau media pilihan. Gunakan komponen editor untuk warna, gerak kamera, efek, transisi, PiP, gambar dan teks. Subtitle memerlukan transkrip baru.
- [x] 24I-H · OPPO CPH2387, APK arm64 tanpa Metro. Simpan dan terapkan ulang Senja Bergerak, cek Gaming Facecam dengan PiP tertaut, ekspor dua MP4 berdurasi 4 detik, verifikasi 1080 × 1920 dan posisi lapisan. Senja tanpa audio, kedua trek AAC hening. TypeScript, 327 tes JavaScript dan 131 tes Kotlin lulus.
- [x] Panduan gestur · Garis tengah, sudut dan skala saat manipulasi saja, rotasi ke kelipatan 45°. Di OPPO, cek saat menggeser teks dan memutar PiP serta setelah dilepas.
- [ ] Verifikasi tambahan · Audit setiap gaya dengan media pengganti nyata, campuran bersuara dan video dengan kecepatan variabel.

### 24J · Ketepatan frame dan sinkronisasi audio

- [x] Pertahankan B-frame sebelum batas potong dengan membaca frame acuan yang diperlukan decoder. Batasi pembacaan tambahan hingga 16 referensi dan kurang dari satu detik sesudah batas. Waktu audio tetap mengikuti potongan asli.
- [x] OPPO CPH2387, APK rilis arm64 tanpa Metro, Senja Bergerak 1080p selama 4 detik dengan batas 30 fps. Video Senja 24 fps kini menghasilkan 96 frame, sebelumnya 93. Lama tampilan frame terakhir turun dari 166,67 ms ke 41,67 ms.
- [x] OPPO yang sama, video sintetis 60 fps menghasilkan 120 frame pada 30 fps selama 4 detik. Selisih audio terhadap gambar sekitar +0,04 ms pada empat penanda dalam MP4. Pengukuran ini tidak mencakup latensi layar atau speaker.
- [x] TypeScript, 327 tes JavaScript dan 134 tes Kotlin lulus. Skrip pengukuran menolak MP4 Senja lama dan menerima kedua ekspor baru.
- [ ] Uji perangkat tambahan dengan klip panjang, beberapa sambungan, laju bingkai variabel dan perubahan kecepatan.

### 24K · Template podcast yang mengikuti pembicara aktif

Tujuannya agar fokus video 9:16 berpindah mengikuti giliran bicara sepanjang klip. Gunakan Auto Reframe lokal dari 24D sebagai dasar. Kedua template berikut masih direncanakan.

- [ ] **Podcast Studio** · Untuk rekaman konvensional dengan beberapa orang dalam satu bingkai, ikuti orang yang berbicara. Uji juga pergantian antara kamera lebar dan kamera dekat.
- [ ] **Podcast Konferensi** · Temukan kotak peserta yang berbicara. Perbarui posisi saat rekaman beralih antara kisi, tampilan pembicara dan berbagi layar. Hindari menampilkan peserta yang sama dua kali.
- [ ] Cocokkan gerak bibir dengan waktu suara. Pertimbangkan indikator pembicara aktif jika tersedia. Tahan fokus saat jeda atau interupsi singkat. Tampilkan beberapa peserta saat suara tumpang tindih atau pilihan pembicara meragukan.
- [ ] Izinkan kreator mengunci pembicara dan mengoreksi waktu perpindahan per bagian. Simpan koreksi saat proyek dibuka ulang dan analisis ulang sumber saat template dipakai pada video lain.
- [ ] Uji kedua format dengan rekaman berizin, termasuk perubahan tata letak, kamera mati dan klip di atas batas Auto Reframe saat ini (120 detik). Bandingkan perpindahan di pratinjau dan MP4, sinkronisasi audio serta penggunaan RAM pada HP 4 GB.

## Tahap 25 · Ngeklip Library dan persiapan beta

- [x] 25A · Fondasi katalog JSON berversi, pencarian, favorit, pratinjau sesuai permintaan, salinan offline dan verifikasi ukuran serta SHA-256.
- [x] 25B · Siapkan 192 kandidat SFX lokal, halaman kurasi dan pembuat paket rilis dengan pemeriksaan data hak penggunaan. Delapan efek bawaan tetap tersedia.
- [x] Akun uji · Supabase Auth email dan kata sandi, sesi SecureStore, transfer manual terenkripsi antar-HP, RLS, kedaluwarsa 10 menit dan pembatalan. Uji dua sesi dengan data sintetis.
- [x] Kunci API akun · Simpan kunci baru terenkripsi, pulihkan otomatis saat login dan sediakan migrasi semua kunci lokal sekali dengan persetujuan. Pisahkan salinan lokal dari kunci akun dan tolak penulisan versi lama.
- [x] Uji Supabase dua sesi memakai kunci sintetis, isolasi antar-akun dan penghapusan. Uji Kotlin untuk paket terenkripsi rusak, penyedia kustom dan kata sandi berbeda.
- [x] OPPO CPH2387 · Verifikasi sesi lama setelah pembaruan. Panel kunci akun menampilkan Verifikasi kata sandi tanpa logout atau unggahan kunci lokal.
- [ ] Akun uji · Verifikasi pendaftaran lewat email dan transfer kunci dummy pada dua HP Android. Periksa kode salah, buka ulang dan hapus salinan lokal.
- [x] 25C · Pilih 24 SFX dari 192 kandidat dan siapkan enam musik instrumental Sound. Periksa format dan level, dengarkan kandidat dan siapkan halaman kurasi privat.
- [ ] 25C · Tinjau bukti hak distribusi, klaim, loop dan campuran narasi sebelum menyetujui setiap aset. Target bertahap 200 SFX termasuk efek bawaan dan 30 musik latar. Hitung hanya aset yang lolos.
- [x] 25D · Hubungkan Supabase Storage lewat HTTPS. Uji satu WAV sintetis, verifikasi hash, perbarui dan tarik entri uji. Hapus berkas uji. Katalog utama revisi 1 masih kosong.
- [ ] 25D · Terbitkan paket yang disetujui, lalu verifikasi pratinjau, penyimpanan offline dan ekspor di HP. Simpan bukti lisensi internal terpisah.
- [x] 25E · OPPO CPH2387, Android 14, RAM 4 GB. Buka ulang proyek Gaming Facecam dari 24J, putar dua lapisan Senja, tambahkan GIF sintetis dan Desir bawaan tanpa unduh. Ekspor 1080 × 1920 H.264 + AAC selama 4 detik. Seluruh 96 frame sesuai 24 fps sumber pada batas 30 fps. Impor ulang MP4 berhasil.
- [x] 25E · Perbaiki Auto Reframe yang gagal pada APK rilis. R8 kini mempertahankan konstruktor empat komponen ML Kit. Sesudah `:app:assembleRelease`, jalankan `node scripts/check-mlkit-release.mjs`. Uji ulang pada MP4 Senja tanpa wajah di OPPO selesai dengan pesan “Wajah kurang jelas” dan tidak mengubah bingkai.
- [ ] 25E · Uji deteksi facecam otomatis di rekaman gim serta perpindahan pembicara Auto Reframe dengan wajah nyata yang diizinkan. Uji unit memakai koordinat sintetis.
- [ ] 25E · Ulangi pengukuran pembukaan dan frame lambat pada sesi lebih panjang sebelum beta.

#### Hasil awal 25E

Tiga putaran Senja per versi di OPPO yang sama. Pengukuran 25E dan ekspor dilakukan sebelum perbaikan ML Kit. Pemindaian diuji ulang di APK akhir. Statistik Android `gfxinfo` mengukur antarmuka, bukan frame MP4. Satu sesi per versi belum cukup untuk menyimpulkan perubahan performa secara umum.

| Pengukuran | 24J | 25E |
| --- | ---: | ---: |
| Frame UI tersendat | 103/716 (14,39%) | 58/778 (7,46%) |
| Waktu frame p50 / p95 / p99 | 19 / 27 / 42 ms | 19 / 25 / 73 ms |
| Vsync terlewat | 2 | 7 |
| PSS pada tiga sampel (KiB) | 211790 / 225313 / 229337 | 211847 / 217431 / 223125 |
| Buka detail template dari proses mati | 1520 ms | 2875 ms setelah pemasangan |

Seek ke 00:02.598 tepat di kedua versi. Tangkapan layar selesai setelah 1,70 dan 1,82 detik termasuk ADB dan pengambilan gambar. Latensi dekoder belum terukur.

Jalankan `node scripts/editor-clock-bench.mjs` dengan runtime yang sama. Median tujuh putaran 20.000 iterasi di komputer turun dari 4,53 menjadi 1,18 ms untuk proyek sederhana dan dari 284,98 menjadi 16,47 ms untuk 32 segmen dengan 12 klip tambahan. Checksum tetap 399980000 dan 3615791622.

- [ ] 25F · Siapkan pengujian tertutup dengan pengguna awal dan kumpulkan umpan balik sebelum monetisasi.

## Optimasi Whisper lokal · prioritas HP 4 GB

**Ditunda sejak 2 Januari 2027.** Saat dilanjutkan, mulai dari pengukuran memori decoder dengan `bestOf: 1` dan uji percakapan panjang berbahasa Indonesia di batas 28 detik. Gunakan hasil APK WhisperWords sebagai pembanding. Flash Attention tetap eksperimental.

- [x] Pilih model awal sesuai RAM fisik dan memori tersedia. Tiny untuk 4 GB, Small untuk 6 GB dan Large V3 bila memori cukup. Semua pilihan manual tetap tersedia. Tidak ada pengiriman otomatis ke layanan lain.
- [x] Batasi pemrosesan pada HP 4 GB ke dua utas, satu bagian dan satu kandidat saat percobaan ulang. Potong maksimal 28 detik per bagian lokal. Uji lima menit menghasilkan 11 bagian, sebelumnya 15. Waktu dan rentang klip tetap mengikuti proyek.
- [x] Lepas pratinjau saat transkripsi lokal, hentikan ekstraksi saat dibatalkan dan tunggu model lama dilepas sebelum memulai tugas berikutnya. Gunakan kembali hasil verifikasi dalam proses yang sama selama identitas, ukuran dan waktu perubahan berkas privat tetap sama.
- [x] Uji OPPO CPH2387 RAM 4 GB, Android 14, APK arm64 tanpa Metro. Tiny dipilih otomatis. Klip 480 × 480 berdurasi 10,064 detik dengan suara sintetis bahasa Inggris dan deteksi bahasa otomatis menghasilkan transkrip. Pada pengulangan dengan model tersimpan, dialog selesai sekitar 21,7 detik sejak ketukan, termasuk pemuatan dan ekstraksi. Sampel PSS aplikasi 157 MiB sebelum, tertinggi 324 MiB. Setelah membatalkan percobaan berikutnya pemutar berjalan lagi, transkrip lama tetap tersimpan dan sampel PSS 181 MiB. Proyek serta video uji di HP dibersihkan. TypeScript, 337 tes JavaScript dan 134 tes Kotlin lulus.
- [ ] Ulangi pengukuran pada 4 GB dan 6 GB dengan video panjang serta proyek berlapis.

- [x] Siapkan evaluasi otomatis ketepatan kata bahasa Indonesia dan ukur Tiny Q5_1 di komputer.
- [x] Bandingkan Tiny, Small dan Large V3 pada empat klip sintetis yang sama di komputer.
- [x] Uji klip percakapan sintetis di OPPO dengan Tiny dan Samsung dengan Small.
- [x] Hapus pemisahan paksa pada 48 karakter di Whisper lokal. Periksa kata dan waktu subtitle baru di kedua HP.
- [ ] Uji batas antarbagian audio 28 detik dan kata yang masih digabung model pada rekaman percakapan panjang.
- [ ] Validasi dengan rekaman percakapan berizin dan teks acuan yang diperiksa manusia.

### Evaluasi kata Whisper bahasa Indonesia

Empat klip sintetis eSpeak NG dengan satu suara mencakup narasi, percakapan, gim dan angka. FFmpeg menghasilkan PCM mono 16 kHz. Whisper.cpp b5907 berjalan di CPU dengan dua utas, bahasa id, best-of 1, tanpa teks petunjuk. Ketiga berkas model cocok dengan SHA-256 pada LocalSpeech.kt. Teks acuan hanya dipakai untuk membuat suara dan menghitung kesalahan.

| Model dan metode | Kata diganti | Hilang | Tambahan | WER (64 kata) | Waktu |
| --- | ---: | ---: | ---: | ---: | ---: |
| Tiny Greedy | 25 | 4 | 4 | 51,56% | 3,46 dtk |
| Tiny Beam 3 | 31 | 4 | 2 | 57,81% | 4,57 dtk |
| Small Greedy | 13 | 2 | 1 | 25,00% | 25,50 dtk |
| Small Beam 3 | 17 | 4 | 0 | 32,81% | 27,09 dtk |
| Large V3 Greedy | 3 | 1 | 0 | 6,25% | 140,97 dtk |
| Large V3 Beam 3 | 3 | 1 | 0 | 6,25% | 154,05 dtk |

WER membagi jumlah penggantian, penghapusan dan penyisipan dengan jumlah kata acuan. Huruf besar dan tanda baca diabaikan, imbuhan dan pengulangan kata dipertahankan. Waktu satu putaran mencakup empat kali memuat model. Semua kesalahan Large V3 terdapat pada klip angka. Beam 3 tidak menurunkan WER keseluruhan pada ketiga model. Pengaturan aplikasi tetap. Sampel sintetis ini belum mengukur percakapan asli, pemotongan audio lintas bagian atau kinerja Android.

Untuk mengulang dari direktori proyek, sediakan FFmpeg dan whisper-cli di PATH atau melalui variabel FFMPEG dan WHISPER_CLI. Gunakan berkas model lokal sebagai argumen. Audio sementara dibersihkan setelah proses selesai.

    npm install --prefix .expo/whisper-eval --ignore-scripts --no-audit --no-fund espeak-ng@1.0.2
    node scripts/whisper-id.mjs --legacy-wrap .expo/whisper-tiny-q5.bin .expo/whisper-eval/small-q5_1.bin .expo/whisper-eval/large-v3-q5_0.bin

### Uji Whisper di HP · APK 26G tanpa Metro

Satu kalimat percakapan sintetis 15 kata dikemas sebagai video 480 × 480 dengan AAC mono 16 kHz dan hening di akhir (durasi total 13,439 detik). Kedua perangkat menggunakan bahasa Indonesia dan transkripsi lokal. Waktu dihitung dari ketukan sampai hasil teramati lewat ADB, dengan model tersimpan. PSS menunjukkan sampel tertinggi aplikasi selama pengamatan.

| Perangkat | Model | Kesalahan | WER | Waktu | PSS |
| --- | --- | ---: | ---: | ---: | ---: |
| OPPO CPH2387 Android 14 | Tiny | 12/15 | 80,00% | ~20 dtk | 321 MiB |
| Samsung SM-F721B Android 16 | Small | 7/15 | 46,67% | ~17 dtk | 781 MiB |

Waktu Samsung diambil dari pengulangan karena pembacaan status pertama terputus. Pratinjau memisahkan “l” dan “upa” pada 3,25 detik. Saat itu Whisper lokal membatasi segmen hingga 48 karakter dan tampilan transkrip menyisipkan spasi saat menyatukan segmen. Percobaan komputer pada audio AAC yang sama tidak mereproduksi pemisahan persis ini. Perangkat, profil dan format audio berbeda dari uji WAV di komputer. Hasil satu kalimat belum mewakili percakapan asli. Sumber video dan proyek uji di kedua HP sudah dihapus.

### Batas kata Whisper lokal · APK WhisperWords

Whisper.rn dapat memotong di tengah kata saat membatasi panjang segmen. Pengaturan maxLen 0 mempertahankan segmen asli Whisper. Pembuat subtitle tetap membagi teks menurut spasi dengan batas 28 karakter. Saat mengulang evaluasi komputer, hilangkan opsi --legacy-wrap untuk memakai pengaturan baru.

| Perangkat | Kesalahan sebelumnya | Kesalahan setelah perubahan | Pratinjau subtitle baru |
| --- | ---: | ---: | --- |
| OPPO CPH2387 · Tiny | 12/15 | 11/15 | Empat baris, “komentar” utuh pada 3,605 detik |
| Samsung SM-F721B · Small | 7/15 | 5/15 | Tiga baris, “lupa” utuh pada 1,847 detik dan “komentar” pada 3,482 detik |

APK ARM64 tanpa Metro diuji dalam mode standar dengan MP4 sintetis yang sama. Waktu di tabel menunjukkan awal baris. Akhir segmen tetap 5,440 detik di OPPO dan 5,400 detik di Samsung. Hasil Small masih menggabungkan “kalau kalian”. Kasus “komentar” terbelah pada eksperimen Flash belum diuji ulang dengan Flash aktif. Perubahan hanya berlaku saat membuat transkrip lokal baru. Pada empat WAV sintetis di komputer, jumlah kesalahan Tiny tetap sama dengan dan tanpa batas 48 karakter.

### Uji kapasitas Whisper Large V3 Q5_0 di HP

- [x] Uji Large V3 lokal di OPPO dan Samsung dengan APK 26G dan video sintetis 13,439 detik yang identik dengan tes Tiny dan Small. Kedua percobaan berakhir tanpa transkrip yang bisa diperiksa.
- [x] Periksa RAM sebelum persiapan model dan sebelum pemuatan. Beri pilihan membatalkan, beralih ke model lebih ringan atau tetap lanjut. Groq tetap memerlukan persetujuan pengiriman audio.
- [ ] Uji pembatalan pekerjaan native serta pemulihan editor ketika Android membuat ulang Activity. Ulangi pengukuran di Samsung setelah perbaikan.

| Perangkat | MemAvailable awal | PSS aplikasi tertinggi teramati | Hasil |
| --- | ---: | ---: | --- |
| OPPO CPH2387 4 GB | 1.048 MiB | 1.030 MiB | Android menghentikan proses karena LOW_MEMORY |
| Samsung SM-F721B 8 GB | 2.078 MiB | 1.997 MiB | Activity dibuat ulang, hasil tidak muncul dan proses dihentikan manual |

OPPO memeriksa model yang sudah ada. Saat pengamatan pada detik ke-48, proses telah berhenti. Sampel PSS terakhir sebelum penghentian diambil sekitar detik ke-29 sehingga penggunaan puncak sebenarnya tidak diketahui.

Samsung mengunduh model hingga sekitar detik ke-104 termasuk pemeriksaan awal. Transkripsi teramati pada detik ke-110. Antara detik ke-141 dan 151 Android membuat ulang MainActivity dalam proses yang sama dan aplikasi kembali ke Beranda. Penyebab pembuatan ulang belum dipastikan. CPU tetap aktif dan sisa swap sistem turun hingga 36 KiB. PSS mencakup swap, sehingga angka ini tidak seluruhnya berada di RAM fisik. Setelah penghentian manual dan pembukaan ulang, PSS aplikasi turun ke 172 MiB. Suhu baterai dari 36,3 °C menjadi 40,1 °C. Status termal yang terbaca tetap 0.

Sumber uji telah dihapus dari kedua perangkat dan tidak ada proyek uji yang terlihat di daftar. Model tetap tersedia. Untuk sementara gunakan Tiny di OPPO dan Small di Samsung. Satu percobaan per perangkat belum cukup untuk menentukan batas minimum RAM bagi Large V3.

### Rekomendasi dan optimasi Whisper lokal

- [x] Tiny untuk kelas 4 GB, RAM tidak terdeteksi, RAM tersedia di bawah 1.024 MiB atau perangkat yang melaporkan memori rendah. Small untuk kelas 6–8 GB. Large V3 tetap opsional dan eksperimental. Rekomendasi otomatis Large memakai perkiraan kelas 12 GB atau lebih (minimal 10.240 MiB terbaca Android) dengan minimal 4.096 MiB tersedia. Ambang ini perlu divalidasi di HP 12 GB. [MemoryInfo Android](https://developer.android.com/reference/android/app/ActivityManager.MemoryInfo) melaporkan RAM yang dapat diakses sistem.
- [x] Uji komputer dengan Whisper.cpp b5907, Large V3 Q5_0, dua utas CPU, bahasa id, best-of 1, batas 48 karakter dan WAV percakapan 15 kata dari skrip evaluasi. Urutan tanpa, dengan, dengan, tanpa Flash Attention. Puncak memori fisik proses Windows (PeakWorkingSet64) masing-masing 1.663, 1.513, 1.513 dan 1.663 MiB. Durasi 41,87, 38,86, 39,72 dan 45,74 detik. Keempat hasil cocok dengan teks acuan. Angka Windows tidak dapat dibandingkan langsung dengan PSS Android.
- [x] Bandingkan Flash Attention di Android pada Tiny dan Small. [whisper.rn](https://github.com/mybigday/whisper.rn/blob/main/src/index.ts) menonaktifkannya secara bawaan dan menyarankan GPU. Aplikasi memakai CPU. Penghematan 150 MiB pada satu klip di komputer belum membuktikan Large aman di OPPO.
- [ ] Ukur pengaruh bestOf 1 saat pengenalan diulang pada segmen sulit. Bandingkan kesalahan kata dan puncak RAM. Model saat ini sudah memakai [kuantisasi Q5](https://github.com/ggml-org/whisper.cpp#quantization).
- [x] Peringatan RAM kini muncul di dalam panel proses agar tidak tertutup. Di APK WhisperRAM tanpa kontrol eksperimen, pilihan Tiny di OPPO dan Small di Samsung berhasil kembali ke model ringan tanpa memuat Large atau mengganti transkrip.

### Perbandingan Flash Attention di Android

Build uji memakai EXPO_PUBLIC_WHISPER_AB=1 saat bundling. Build standar menyembunyikan kontrol uji dan mematikan Flash Attention. Klip sintetis 13,439 detik dengan 15 kata sama dengan tes sebelumnya. Urutan tiap HP adalah standar, Flash, Flash, standar. Waktu dari pemuatan model sampai hasil tersedia mencakup ekstraksi dan pelepasan model. Verifikasi berkas dan unduhan tidak dihitung. PSS adalah rata-rata dari sampel tertinggi proses Ngeklip per putaran, termasuk swap.

| Perangkat dan model | Mode | Waktu per putaran (ms) | PSS (MiB) | Kesalahan kata |
| --- | --- | ---: | ---: | ---: |
| OPPO CPH2387 Tiny | Standar | 12.925 dan 12.454 | 331,7 | 12/15 |
| OPPO CPH2387 Tiny | Flash | 10.844 dan 10.848 | 264,1 | 11/15 |
| Samsung SM-F721B Small | Standar | 13.856 dan 23.483 | 743,2 | 7/15 |
| Samsung SM-F721B Small | Flash | 15.399 dan 19.826 | 615,1 | 7/15 |

PSS turun 20,4% di OPPO dan 17,2% di Samsung. Flash mempercepat kedua putaran di OPPO. Waktu Samsung bervariasi dan teksnya sama pada kedua mode. Di OPPO, Flash mengubah teks dan memisahkan “komentar” di antara segmen. Satu kalimat sintetis belum cukup untuk mengaktifkannya secara bawaan atau menyimpulkan dampak pada Large V3. Lanjutkan dengan rekaman berizin yang lebih panjang dan ukur ketepatan kata per model.

## Tahap 26 · Optimasi aplikasi untuk RAM 4 GB

- [x] 26A · Jeda pemutaran dan hentikan pembaruan waktu saat editor tidak terlihat. Lepas lapisan pratinjau dan pemutar tambahan. Pertahankan posisi pemutar utama serta riwayat edit. Hentikan juga pratinjau template dan audio pustaka saat layar ditinggalkan.
- [x] 26A · OPPO CPH2387, Android 14, APK arm64 tanpa Metro. Proyek Senja Gaming Facecam empat detik kembali pada 00:02.598 dengan kedua video dan teks. Putar, jeda dan pencarian waktu berfungsi setelah tiga siklus tambahan.
- [x] 26B · Muat thumbnail hanya untuk kartu yang terlihat, gabungkan permintaan duplikat, pulihkan JPEG rusak dan bersihkan gambar tanpa sumber. Gunakan kembali dokumen proyek yang belum berubah. Antrean diuji dengan 300 permintaan simulasi.
- [x] 26B · Pratinjau rentang manual dan rekomendasi YouTube memakai pemutar sematan. Pengambilan MP4 dimulai saat impor.
- [x] 26B · OPPO CPH2387, APK arm64 tanpa Metro. Thumbnail proyek sintetis tujuh detik identik setelah aplikasi dibuka ulang. Uji manual Big Buck Bunny 00:00–00:15 berhasil diputar, diulang dan kembali ke pilihan rentang. Jalur AI dan impor tidak diuji ulang di HP.
- [x] 26C · Sesuaikan buffer pratinjau dengan RAM, nonaktifkan trek audio Android untuk lapisan senyap dan hindari seek berulang pada frame jeda yang sama. Uji putar, jeda dan seek Senja Gaming Facecam di OPPO CPH2387.
- [x] 26D · Gabungkan pembaruan geser, cubit, rotasi, crop dan timeline per frame. Uji simulasi 240 gerakan dalam 60 frame termasuk trim PiP Gaming Facecam, magnet, pembatalan dan pelepasan jari.
- [x] 26D · Ukur frame UI saat menggeser timeline dan facecam di OPPO. Perbandingan mencakup perubahan 26D dan 26E sekaligus.
- [x] 26E · Pratinjau adaptif 360p, 540p dan 720p di editor dan template. Batas berlaku pada komposisi. Sumber dekoder, koordinat edit dan pengaturan ekspor tetap terpisah.
- [x] 26E.1 · Pisahkan transformasi video sementara dari dokumen pemutaran. Gerakkan penanda timeline dengan Reanimated. Saat template dijeda dan pemutar siap tetapi belum menampilkan frame setelah 450 ms, minta satu gambar dari posisi sumber.
- [x] 26E.1 · Uji ulang pada Samsung SM-F721B sesuai pilihan pengguna. Periksa frame awal template dan editor, putar, jeda, seek, geser facecam dan urungkan. Hasil Samsung dicatat terpisah.
- [ ] Bandingkan ulang dengan 26C pada OPPO CPH2387 saat tersedia.
- [x] 26F · Ukur waktu ekspor, suhu AP dan baterai, serta penggunaan CPU proses pada Samsung SM-F721B.
- [x] 26G · Uji video panjang dan proyek kompleks.
- [x] 26H · Ulangi pengukuran dan pemeriksaan stabilitas di Samsung SM-F721B.
- [x] Siapkan video sintetis 30 menit dengan penanda sinkronisasi gambar dan suara untuk pengujian ulang 4 GB.
- [ ] Ulangi 26G dan 26H di OPPO 4 GB dengan proyek panjang berlapis, termasuk pemeriksaan sinkronisasi suara.

### Pengukuran awal 26A

Dua sampel per versi dengan proyek yang sama di OPPO. Nilai dalam MiB dari Android dumpsys meminfo. Waktu dihitung dari saat kembali ke layar utama Android.

| Pengukuran | Sebelum 26A | 26A |
| --- | --- | --- |
| PSS aplikasi setelah 11 detik di latar belakang | 197,3 dan 164,0 | 138,8 dan 130,1 |
| Memori grafis setelah 11 detik di latar belakang | 26,8 dan 27,1 | 15,0 dan 14,6 |
| Memori grafis 2 detik setelah editor muncul kembali | 46,9 dan 46,9 | 59,4 dan 59,1 |

Memori grafis naik sementara saat pratinjau dibuat ulang. Pada pengulangan kedua, nilainya kembali ke 46,2 MiB setelah menunggu. Sesi, kondisi awal dan penggunaan swap berbeda. Uji ini belum mengukur penggunaan memori selama pengeditan panjang.

### Pengukuran awal 26C

OPPO CPH2387, APK arm64 tanpa Metro. Satu pengukuran per versi dari aplikasi tertutup dengan proyek Senja Gaming Facecam empat detik yang sama. PSS aplikasi dalam MiB dari Android dumpsys meminfo.

| Posisi pengukuran | 26B | 26C |
| --- | --- | --- |
| Enam detik setelah membuka proyek | 224,1 | 198,1 |
| Setelah putar dan jeda | 210,8 | 201,4 |
| Setelah seek ke 2,614 detik | 213,2 | 196,0 |

Swap PSS setelah seek naik dari 0,3 menjadi 12,7 MiB. Kondisi memori berbeda dan video sangat pendek. Hasil ini belum mengukur performa proyek panjang atau membuktikan penghematan yang konsisten.

### Pengukuran 26D–26E

OPPO CPH2387, Senja Gaming Facecam empat detik. Android gfxinfo direset sebelum tiga geseran masing-masing 800 ms. Angka menunjukkan frame UI tersendat dan waktu frame persentil ke-95. Pengujian membandingkan 26C dan gabungan 26D–26E. Dampak penjadwalan gestur dan perubahan komposisi belum diisolasi.

| Gerakan | 26C | 26E Otomatis |
| --- | --- | --- |
| Timeline | 4/214 (1,87%), 27 ms | 7/216 (3,24%), 36 ms |
| Facecam | 3/151 (1,99%), 24 ms | 8/147 (5,44%), 34 ms |

Setelah proyek dibuka ulang, dua ulangan timeline Otomatis menghasilkan 3,36% dan 3,28% frame tersendat. Tiga pengukuran dengan batas 720p menghasilkan 4,72%, 2,40% dan 1,40%. Area editor biasa lebih kecil daripada batas 720p. Hasil belum menunjukkan peningkatan kelancaran. Uji perangkat mencakup penyimpanan pilihan 720p, pemulihan Otomatis, layar penuh, putar, jeda dan posisi lapisan. Pada pembukaan pertama template, area video utama hitam sampai pemutaran dimulai. Gejala tidak terulang saat template dibuka lagi, termasuk setelah aplikasi dihentikan. Mode 540p diuji secara otomatis. Tidak ada ekspor pada uji ini.

### Pemeriksaan 26E.1

Simulasi lokal membandingkan 120 gerakan pada komponen 26E dan 26E.1 dengan data Gaming Facecam. Dengan properti induk tetap, pemanggilan ulang fungsi pembuat isi pratinjau selama geser PiP turun dari 120 ke 0. Kedua versi menyimpan satu perubahan yang identik saat dilepas. Urutan 21 permintaan seek tetap sama. Simulasi memakai pengganti hook React dan pemutar. Angka ini tidak mengukur frame GPU atau latensi layar. Pengaturan resolusi dan komposisi video 26E dipertahankan agar dapat dibandingkan.

### Uji perangkat 26E.1 · Samsung SM-F721B, Android 16

Pada APK 26E.1, PiP terkadang kosong sebelum pemutaran pertama. Build 26F juga menyiapkan gambar awal untuk PiP saat dijeda di awal timeline. Demo Senja memakai poster bawaan pada waktu sumber nol. Sumber lain meminta frame sesuai posisi setelah 450 ms. Video utama dan PiP terlihat saat template dibuka, termasuk setelah aplikasi ditutup dan dibuka lagi. Posisi awal PiP di editor diverifikasi ulang setelah perbaikan terakhir.

Tiga geseran masing-masing 800 ms per pengukuran menghasilkan 1/162 frame tersendat untuk timeline (0,62%, P95 12 ms) dan 1/144 untuk facecam (0,69%, P95 14 ms). Pengukuran dilakukan sebelum penyesuaian terakhir poster PiP di editor. Perangkat berbeda dari pengujian 26C dan 26E. Belum ada kesimpulan perbaikan kinerja di OPPO.

### Pengukuran ekspor 26F

Gunakan APK tanpa Metro. Buka demo Gaming Facecam dengan Senja, pilih **Ekspor**, lalu pilih resolusi, 30 fps dan bitrate Otomatis. Pastikan tombol **Simpan ke galeri** terlihat. Ganti SERIAL dengan nomor perangkat dari `adb devices`.

- `node scripts/render-bench.mjs SERIAL --check` memeriksa layar, penghitung CPU dan akses metadata hasil tanpa menekan tombol.
- `node scripts/render-bench.mjs SERIAL --export` menekan tombol sekali dan menyimpan satu video di galeri. Tunggu status akhir aplikasi sebelum mengulang. Skrip hanya mencetak hasil di terminal.

Durasi pertama mencakup persiapan, render dan finalisasi MP4 dari perintah ketuk sampai aplikasi memberi nama file sebelum menyalinnya ke galeri. Durasi kedua berakhir saat MediaStore mengonfirmasi hasil sehingga termasuk jeda pemeriksaan. Waktu CPU dihitung dari selisih tick proses Ngeklip, termasuk thread aplikasi, tanpa proses layanan codec terpisah. Rata-rata inti setara adalah waktu CPU dibagi waktu nyata pada interval sampel yang sama. Suhu AP dan baterai diambil pada awal dan akhir pengukuran.

Samsung SM-F721B, Android 16, APK arm64 tanpa Metro, Senja Gaming Facecam 4 detik. Satu percobaan per resolusi dalam urutan berikut.

| Resolusi | Sampai mulai simpan | Terdeteksi di galeri | CPU proses sampai mulai simpan | Inti setara | Suhu AP | Baterai |
| --- | --- | --- | --- | --- | --- | --- |
| 720 × 1280 | 5,145 dtk | 6,286 dtk | 1,64 dtk | 0,31 | 41,1 → 42,6 °C | 36,4 → 36,4 °C |
| 1080 × 1920 | 1,192 dtk | 2,553 dtk | 1,49 dtk | 1,18 | 41,2 → 41,2 °C | 36,6 → 36,6 °C |

Sampel CPU terdekat setelah awal penyimpanan terlambat 67 dan 74 ms. Status termal Android 0 pada awal dan akhir kedua uji. FFmpeg berhasil mendekode masing-masing 96 frame H.264 pada 24 fps sesuai sumber dan audio AAC. Durasi kontainer 4,027 detik. Frame 24 memuat video, PiP dan teks pada kedua hasil. Pengaruh urutan dan inisialisasi pertama belum diisolasi. Untuk perbandingan berikutnya, selang-seling urutan resolusi dan pisahkan hasil pertama dari pengulangan.

### Proyek panjang 26G

- Simulasi data proyek dengan sumber 30 menit, 64 potongan, 12 klip tambahan, 32 lapisan teks, enam gambar, dua PiP dan 3.720 subtitle. Durasi hasil 31 menit. Uji serialisasi JSON, pembacaan ulang, 1.000 perpindahan waktu, klip terakhir dan batas subtitle. Simulasi ini tidak membuka dekoder.
- Pada 40.000 subtitle sintetis, pencarian biner memilih blok yang sama dengan pemindaian berurutan. Untuk lebar 360 dp, jumlah akses elemen saat membuka lima detik terakhir turun dari 40.001 menjadi 166. Saat seluruh durasi terlihat, jumlahnya turun dari 40.001 menjadi 1.040. Angka dihitung dengan Proxy JavaScript terhadap versi 290540b. Ini mengukur akses array saat memilih blok tampilan.

- Samsung SM-F721B, Android 16, APK 26G tanpa Metro. Proyek video sintetis 30 menit (H.264 720p, 24 fps, sekitar 93 kb/s, tanpa suara) berhasil disimpan dan dibuka ulang dengan PiP tata letak Gaming dan teks. Setelah tiga geseran 800 ms, video mencapai 29:47, bisa diputar hingga 29:50 lalu dijeda. Android mencatat 1 dari 162 frame UI tersendat (0,62%), median 8 ms, P95 11 ms dan P99 12 ms.
- Sampel RAM PSS aplikasi sebesar 270,2 MiB untuk video utama, 336,4 MiB setelah proyek berlapis dibuka ulang, 342,9 MiB setelah geseran dan 357,3 MiB saat diputar mendekati akhir. Puncak penggunaan belum diukur.
- Pada enam ketukan di linimasa, sampel gambar pertama yang cocok dengan pola warna akhir terlihat dalam 387–840 ms. Angka ini mencakup transfer ADB dan interval pengambilan layar sekitar 400 ms sehingga waktu seek aktual belum diketahui secara presisi.
- Uji ini belum mencakup pemutaran kontinu 30 menit, video berbitrate tinggi, deteksi wajah atau perangkat RAM 4 GB. Proyek dan sumber uji dihapus setelah pengukuran. Verifikasi otomatis lulus untuk 360 tes JS, 134 tes Android, TypeScript dan pemeriksaan ML Kit.

### Stabilitas editor 26H

Samsung SM-F721B, Android 16, APK 26G tanpa Metro. Lima kali membuka demo Senja Gaming Facecam dari daftar Proyek, memutar hingga 00:04 dan kembali ke daftar. Pada putaran 1, 3 dan 5, aplikasi masuk latar belakang sebelum pemutaran. Semua putaran selesai dengan PID yang sama. Proyek uji dihapus. Seluruh 360 tes JavaScript dan pemeriksaan TypeScript lulus.

PSS aplikasi dalam MiB dari dumpsys meminfo. Sampel diambil sekitar 3 detik setelah membuka editor, 11 detik setelah kembali ke beranda Android, 3 detik setelah memulihkan aplikasi dan sekitar 5 detik setelah menutup editor. Tanda — berarti aplikasi tetap di depan.

| Putaran | Editor | Latar belakang | Editor kembali | Daftar proyek |
| --- | ---: | ---: | ---: | ---: |
| 1 | 292,2 | 221,0 | 268,4 | 279,0 |
| 2 | 279,9 | — | — | 282,3 |
| 3 | 281,1 | 222,2 | 270,1 | 282,5 |
| 4 | 282,2 | — | — | 285,7 |
| 5 | 286,2 | 231,7 | 276,1 | 285,4 |

Sebelum pengulangan, PSS daftar proyek 294,7 MiB. Dari penutupan pertama hingga kelima PSS naik 6,3 MiB (selisih dihitung sebelum pembulatan), lalu turun ke 275,0 MiB setelah tambahan 11 detik. Memori grafis saat di latar belakang berkisar 13,5–14,8 MiB. Lima putaran pendek belum cukup untuk menyingkirkan kemungkinan kebocoran memori selama sesi panjang atau menguji pemulihan setelah Android menghentikan proses.

**Evaluasi tahap 26.** OPPO 4 GB sudah diuji untuk pelepasan pratinjau, thumbnail, pemutaran dan gestur. Pengukuran gestur 26D–26E di OPPO memburuk dibanding 26C. Uji lanjutan 26E.1, ekspor 26F, proyek panjang 26G dan stabilitas 26H dilakukan di Samsung. Perlu pengukuran ulang pada OPPO yang sama sebelum menyimpulkan performa akhir di RAM 4 GB.

### Persiapan uji ulang 4 GB

Dengan FFmpeg di PATH atau variabel FFMPEG menunjuk ke berkas program, jalankan dua perintah berikut dari direktori proyek. Gunakan nama berkas baru saat membuat sumber. Untuk memeriksa ulang berkas yang sudah ada, cukup jalankan perintah kedua.

    node scripts/export-timing.mjs generate-long .expo/26h-sync.mp4
    node scripts/export-timing.mjs check-long .expo/26h-sync.mp4

Sumber sintetis H.264 720p 24 fps dan AAC 48 kHz memuat garis bergerak, kilatan dan klik tiap detik. Pemeriksa membaca empat detik mulai 00:00, 15:00 dan 29:56, memeriksa waktu setiap frame dan menolak selisih suara lebih dari satu frame. Pada komputer, seluruh 288 frame dan 12 pasangan penanda lulus dengan selisih +0,04 ms. Salinan dengan audio sengaja ditunda 125 ms ditolak pada penanda pertama (+124,38 ms). Hasil ini hanya memvalidasi berkas sumber. Sinkronisasi pratinjau di OPPO masih perlu diukur.

## Pemeriksaan sebelum rilis · §15 dan §18

Catat model HP, RAM, versi Android, build, sumber video dan hasil setiap pengujian. Prioritaskan HP kelas menengah. Optimasi pratinjau harus mempertahankan fitur dan pilihan kualitas ekspor.

- [ ] **6–8 GB RAM** — ukur waktu buka editor, latensi seek, frame yang terlewat, penggunaan memori dan sinkronisasi audio saat beberapa layer diputar.
- [ ] **3–4 GB dan ≥12 GB RAM** — ulangi skenario yang sama untuk membandingkan stabilitas.
- [ ] Uji video lokal potret dan lanskap, frame rate variabel, video panjang, ruang hampir penuh serta aplikasi masuk latar belakang atau dihentikan saat render.
- [ ] Selesaikan alur MP4 → pilih rentang → teks 9:16 → simpan dan buka ulang → ekspor → galeri. Periksa akurasi waktu, audio, visual dan pembersihan cache.
- [ ] Ukur target awal keberhasilan render ≥95% pada perangkat yang didukung dan penyelesaian klip pertama ≥70%.
- [ ] Pastikan tidak ada cacat kehilangan proyek yang diketahui, kebocoran kunci, akses tulis tanpa izin atau unduhan penuh tanpa pemberitahuan.
