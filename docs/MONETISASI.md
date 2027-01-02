# Monetisasi Ngeklip

Catatan keputusan produk untuk pengembangan. Fitur komersial belum aktif.

## Keputusan

| Akun | Pengalaman |
| --- | --- |
| Clipper | Render lokal tanpa batas, tanpa watermark. Setiap ekspor berhasil menjadi kesempatan menampilkan iklan interstitial setelah file tersimpan. |
| ✦ Nova | Keanggotaan berbayar bebas iklan. Gunakan gradasi ungu, magenta dan oranye, tombol “Upgrade ke Nova” dan tagline “Bebas berkarya, tanpa jeda.” |
| Founder | Identitas pendukung awal. Masa akses Nova ditentukan terpisah. |
| Team | Identitas internal tim Ngeklip. |

Pertahankan proyek lokal, editor multitrack, ekspor 720p dan 1080p, Whisper lokal, AI dengan API pribadi serta fungsi dasar gaming facecam dalam akses gratis. Penyedia AI pengguna tetap dapat membatasi atau menagih pemakaian. Jangan kenakan kredit Ngeklip untuk render lokal atau API pribadi.

### Unity Ads untuk Android

Ngeklip memakai Unity LevelPlay di modul Android Kotlin sesuai [panduan mediasi Unity](https://docs.unity.com/en-us/grow/ads/mediation/unity-ads-in-mediation). Pada tangkapan layar LevelPlay, Unity Ads dan ironSource keduanya aktif untuk Interstitial dan Rewarded. AdMob tidak digunakan.

- [ ] Sebelum mendaftar, cocokkan ID rilis Android `com.devbyjvlian.ngeklip` di konfigurasi Expo, APK/AAB hasil build dan Google Play. APK uji lama memakai ID berbeda. Pertahankan instalasi lama sampai pemindahan proyek lokal terverifikasi.
- [x] Daftarkan Ngeklip Android di LevelPlay sebagai aplikasi sementara, hubungkan [jaringan Unity Ads](https://docs.unity.com/en-us/grow/levelplay/sdk/android/networks/guides/unity-ads) dan buat dua unit iklan.
- [x] Sediakan App Key LevelPlay untuk uji integrasi atas permintaan dari Pengaturan. Build biasa tidak menyertakan SDK atau adapter.
- [x] Gunakan ID unit Rewarded LevelPlay yang disalin dari dashboard untuk build internal khusus aset.
- [x] Gunakan ID unit [interstitial](https://docs.unity.com/en-us/grow/levelplay/sdk/android/interstitial-integration) dari dashboard pada APK internal. Kredensial administrasi tetap di luar aplikasi dan repo.
- [ ] Periksa status Nova dan persyaratan privasi sebelum inisialisasi. Lewati iklan bila status belum jelas. Periksa kembali kelayakan dan kesiapan iklan saat file berhasil disimpan. Jangan kirim isi proyek, judul, tautan sumber atau kunci AI ke SDK.
- [ ] Verifikasi adapter dan iklan uji dengan [LevelPlay Integration Test Suite](https://docs.unity.com/en-us/grow/levelplay/sdk/android/integration-test-suite) pada APK tanpa Metro. Uji alur ekspor aplikasi secara terpisah di OPPO 4 GB dan Samsung. Ukur RAM serta waktu sampai file tersedia dengan dan tanpa SDK.
- [ ] Sebelum produksi, periksa deklarasi data, konfigurasi jaringan, batas frekuensi dan penonaktifan mode uji. Pastikan tidak ada tayangan produksi selama pengembangan.

### Uji internal Android tanpa Metro

Dari folder `android` jalankan `.\gradlew.bat :app:assembleRelease -PngeklipAdsTest=true -PreactNativeArchitectures=arm64-v8a` dengan Node dalam mode produksi. Pisahkan APK ini dari berkas distribusi. Hilangkan properti tersebut untuk build biasa.

1. Buka **Pengaturan → Tentang Ngeklip → Uji iklan LevelPlay**. Batalkan dulu untuk memastikan tidak ada pembukaan otomatis. Lanjutkan hanya pada perangkat uji yang diizinkan.
2. Pilih **Test ads** saja. Jangan gunakan Live ads. Verifikasi masing-masing jaringan dan format secara terpisah. Periksa apakah adapter terdeteksi, iklan dapat dimuat, tampil dan ditutup. Catat kegagalan tanpa menyalin identitas perangkat.
3. Pastikan pengguna dapat kembali ke aplikasi. Pengujian ini tidak membuka aset, tidak mengubah ekspor dan tidak memberikan pendapatan.
4. Pada APK biasa, pastikan menu uji hilang. Periksa dependensi Android dan manifest akhir sebelum distribusi.

### Hasil 2 Januari 2027 · Samsung SM-F721B

APK arm64 tanpa Metro, LevelPlay 9.8.0, Test Suite 1.2.0. Layar jaringan awalnya memilih Live. Setiap permintaan di bawah dilakukan setelah memeriksa indikator **You are using test ads**.

- [x] Membatalkan konfirmasi dengan tombol kembali mempertahankan halaman Tentang Ngeklip. Setelah perbaikan penantian fokus dialog, panel dapat dibuka lagi dalam sesi yang sama.
- [x] Unity Ads 4.22.0 dengan adapter 5.17.0. Rewarded dan Interstitial berhasil dimuat dan membuka aktivitas layar penuh. Setelah Interstitial, browser atau toko aplikasi berada di depan tanpa ketukan pada isi iklan selama pengujian. Periksa alur kembali sebelum rilis.
- [ ] ironSource 9.8.0. Kedua format berstatus Ready tetapi menghasilkan `Mediation No fill` dan masih gagal dimuat setelah masing-masing satu percobaan ulang berjeda. Periksa konfigurasi dan ketersediaan iklan sesuai [panduan Unity](https://docs.unity.com/en-us/grow/levelplay/sdk/android/troubleshooting/troubleshooting-load-errors).
- [ ] Uji OPPO, penutupan iklan, konfirmasi reward satu kali, dan alur pengguna sebenarnya. Uji per jaringan belum membuktikan pemberian akses aset atau pemicu setelah ekspor.

### Aturan iklan

#### Iklan dan pengingat sesudah ekspor

APK dengan `-PngeklipRewarded=true` mendukung Rewarded, Interstitial, dan Banner. Untuk pengujian, aktifkan ketiganya di LevelPlay → Test devices terlebih dahulu. Pada layar ekspor, aktifkan **Dukung Ngeklip** untuk satu ekspor. Tanpa pilihan ini, aplikasi tidak meminta iklan ekspor. Build standar tetap tanpa SDK.

- Setelah ekspor berhasil, tampilkan ajakan Trakteer maksimal sekali dalam tujuh hari per perangkat. Setelah halaman Google Play untuk `com.devbyjvlian.ngeklip` tersedia, gunakan `EXPO_PUBLIC_NGEKLIP_PLAY_LIVE=true` saat build agar ajakan berubah menjadi permintaan penilaian dengan jeda tersendiri.
- Saat ajakan terlihat dan Interstitial siap, tampilkan Banner 320 × 50 di bawah halaman jika lebar cukup. Tombol **Nanti saja · Tonton iklan** menutup ajakan dan meminta Interstitial. Membuka tautan atau kembali ke editor membatalkan iklan layar penuh. Jika iklan belum siap, **Nanti saja** cukup menutup ajakan.
- Di luar jadwal ajakan, gunakan alur Interstitial langsung. Muat iklan sejak pengguna menyetujui uji. Pemuatan berlangsung tanpa indikator teknis. Pengguna tetap bisa menyimpan video kapan saja. Tampilkan iklan satu kali hanya jika sudah siap saat Android mengonfirmasi penyimpanan ke galeri dan mengembalikan URI MediaStore. Jangan menunggu iklan setelah penyimpanan selesai.
- Batalkan kesempatan jika proses gagal, dibatalkan, masuk latar belakang, akun berubah atau jaringan tidak tersedia. Hasil dari layar pemulihan tidak memicu iklan. Jeda uji dua menit berlaku untuk interstitial setelah tayangan Rewarded atau Interstitial dalam sesi yang sama.
- Pada build internal, gunakan `app_metadata.plan` dari sesi Supabase. Nova dapat memasang stiker tanpa reward dan tidak mendapat opsi iklan ekspor. Akun tanpa kolom paket dan tamu dianggap Clipper. Sesi belum siap atau nilai paket tidak dikenal menonaktifkan kedua alur. Sebelum rilis tetap perlu verifikasi pembelian dan masa berlaku di server.

- [x] Samsung SM-F721B, 2 Januari 2027. Dua ekspor Senja 1080p berdurasi 10 detik tersimpan. Saat pemuatan dimulai bersamaan dengan ekspor pertama, iklan tidak muncul. Pada APK pengujian sebelum penyederhanaan UI, panel menampilkan **Iklan siap** sebelum penyimpanan. Unity Ads tampil sekitar dua detik setelah menekan Simpan. Setelah kembali, layar hasil tetap menunjukkan video tersimpan.
- [ ] Periksa callback tayangan saat kembali lewat launcher. Android mencatat aktivitas layar penuh Unity kedua selama dua detik. Jumlah aktivitas belum membuktikan jumlah tayangan. Uji akun Nova di perangkat setelah paket dapat diverifikasi.

#### Kebijakan rilis

- Pastikan file tersimpan dan tersedia walau iklan gagal. Lewati jika offline, iklan belum siap, ekspor gagal atau dibatalkan, atau pengguna Nova. Jangan tampilkan iklan di tengah penyuntingan, analisis atau render.
- Evaluasi satu kali per hasil pada jeda alami. Jika ekspor selesai di latar belakang, jangan memunculkan iklan tiba-tiba saat pengguna kembali. Hindari pemicu ganda dari layar yang dibuka ulang.
- Usulan untuk ekspor beruntun adalah satu kesempatan setelah seluruh antrean selesai. Evaluasi dampaknya lewat R09 sebelum menentukan frekuensi produksi.
- Selama pengujian gunakan simulasi atau iklan uji. Ukur ekspor berhasil, tayangan dan pengguna yang kembali secara agregat tanpa mengumpulkan isi proyek.

### Rewarded · Satu iklan untuk sekali pakai

**Satu reward yang dikonfirmasi memberi satu kesempatan menambahkan stiker yang dipilih.** Menambahkan lagi stiker yang sama perlu reward baru, termasuk di proyek yang sama. Tidak ada masa akses berdasarkan waktu.

- Pratinjau dan pembatalan tidak menggunakan reward. Jika pengolahan gambar gagal atau enam lapisan sudah penuh, kesempatan pakai tetap tersedia.
- Saat stiker masuk ke proyek, satu kesempatan terpakai. Mengatur posisi, membatalkan dan mengulangi perubahan, membuka ulang atau mengekspor proyek yang sama tidak memerlukan iklan. Urungkan tidak mengembalikan kesempatan pakai.
- Satu konfirmasi dihitung satu kali, termasuk saat konfirmasi terlambat setelah iklan ditutup. Dua tayangan berbeda yang sama-sama terkonfirmasi masing-masing memberi satu kali pakai.
- Penyimpanan baru mengabaikan waktu kedaluwarsa versi uji sebelumnya. Stiker yang sudah masuk proyek tetap tersimpan.
- [x] Samsung SM-F721B, 2 Januari 2027. Demo Senja menampilkan kembali stiker lama tanpa membuka akses baru. Setelah satu reward, CLUTCH menampilkan **Siap dipakai sekali** dan GGWP tetap terkunci. Menekan **Pakai** menambah satu lapisan dan langsung mengunci CLUTCH. Percobaan berikutnya meminta konfirmasi iklan baru. Membatalkan dialog dan mengurungkan lapisan tidak mengembalikan akses.
- [ ] Periksa ekspor di perangkat dan tinjau kualitas materi iklan sebelum rilis. Satu tayangan menampilkan ajakan pencairan uang. Pada versi sebelumnya setelah mengurungkan gambar kedua, judul sempat tetap menampilkan Gambar 2 hingga Gambar 1 dipilih lagi.

#### Uji di editor

1. Dari folder Android gunakan `.\gradlew.bat :app:assembleRelease -PngeklipRewarded=true -PreactNativeArchitectures=arm64-v8a`. Flag ini terpisah dari `ngeklipAdsTest`. Build reguler tidak menampilkan stiker beriklan dan tetap menyediakan semua stiker gratis.
2. **Sebelum menonton, daftarkan HP dan aktifkan pengujian untuk Rewarded di [LevelPlay → Test devices](https://docs.unity.com/en-us/grow/levelplay/platform/get-started/integration-testing).** Pilihan Test di panel Integration Test Suite tidak berlaku di editor. Permintaan SDK biasa bisa menghasilkan iklan nyata. Jangan sebarkan APK internal ini.
3. Buka **Aset kreator → Stiker**. Periksa pratinjau CLUTCH dan GGWP, pilih satu, lalu tekan **Tonton iklan**. Hanya setelah konfirmasi pengguna, aplikasi memulai SDK dan meminta iklan. Jika tidak tersedia, pilih stiker gratis atau coba lagi nanti.
4. Setelah [konfirmasi reward](https://docs.unity.com/en-us/grow/levelplay/sdk/android/rewarded-ads-integration), ketuk **Pakai**. Gambar menjadi PNG lokal milik proyek. Tidak ada pemeriksaan ulang akses pada saat memutar atau mengekspor gambar yang sudah dipasang.

Akses tersimpan per akun di perangkat, dengan ruang lokal terpisah untuk tamu. Kesempatan yang belum dipakai tersimpan saat aplikasi ditutup. Sinkronisasi lintas perangkat, validasi server, verifikasi Nova dan kebijakan privasi produksi masih perlu diselesaikan sebelum peluncuran.

## Usulan yang belum diputuskan

| Urutan | Produk | Opsi yang perlu divalidasi |
| --- | --- | --- |
| Rilis | Nova | Rp19.000/bulan, Rp149.000/tahun, atau Rp299.000 sekali bayar untuk Founder terbatas. Uji minat dan biaya sebelum menjanjikan akses seumur hidup. |
| Rilis | Manfaat tambahan Nova | Ekspor 2K/4K, batch lebih besar, efek dan transisi eksklusif, templat, preset dan font lanjutan, Brand Kit, akses awal. |
| Setelah rilis | Iklan opsional | Iklan native di eksplorasi templat dan templat bersponsor berlabel. |
| Setelah rilis | Nova AI | Kredit untuk layanan yang dibiayai Ngeklip, misalnya clipping, transkripsi, terjemahan, dubbing, narasi, penghapusan latar, metadata dan thumbnail. Tampilkan biaya sebelum permintaan. |
| Komunitas | Marketplace | Templat, animasi, LUT, grafis, intro, outro, musik dan SFX. Simulasi pembagian 75% kreator dan 25% Ngeklip. Definisikan dasar pembagian, biaya platform, pajak dan pengembalian dana sebelum peluncuran. |
| Lanjutan | Brand Kit | Logo, warna, font, intro dan outro per channel serta preset ekspor. |
| Lanjutan | Nova Cloud | Kuota penyimpanan, sinkronisasi, backup, riwayat versi, kolaborasi dan render cloud. Hitung biaya terpisah dari paket seumur hidup. |
| Jangka panjang | Ngeklip Studio | Tim, aset bersama, persetujuan karya, beberapa channel, automasi dan API untuk agensi. |

Pertimbangkan Google Play Billing untuk pembelian. Tinjau kebijakan aktual, persetujuan privasi, verifikasi dan pemulihan pembelian sebelum rilis. Pembelian supporter dalam spesifikasi tetap ada di backlog sampai hubungan dengan Founder dan Nova diputuskan.

Untuk paket aset lihat [riset pustaka kreator](PUSTAKA-KREATOR.md).
