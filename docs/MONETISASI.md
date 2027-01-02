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
- [ ] Cocokkan ID unit [interstitial](https://docs.unity.com/en-us/grow/levelplay/sdk/android/interstitial-integration) sebelum memasang iklan setelah ekspor. Pisahkan dari Placement ID Unity Ads. Simpan kredensial administrasi di luar aplikasi dan repo.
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

- Pastikan file tersimpan dan tersedia walau iklan gagal. Lewati jika offline, iklan belum siap, ekspor gagal atau dibatalkan, atau pengguna Nova. Jangan tampilkan iklan di tengah penyuntingan, analisis atau render.
- Evaluasi satu kali per hasil pada jeda alami. Jika ekspor selesai di latar belakang, jangan memunculkan iklan tiba-tiba saat pengguna kembali. Hindari pemicu ganda dari layar yang dibuka ulang.
- Usulan untuk ekspor beruntun adalah satu kesempatan setelah seluruh antrean selesai. Evaluasi dampaknya lewat R09 sebelum menentukan frekuensi produksi.
- Selama pengujian gunakan simulasi atau iklan uji. Ukur ekspor berhasil, tayangan dan pengguna yang kembali secara agregat tanpa mengumpulkan isi proyek.

### Rewarded · Satu aset selama 24 jam

**Tersedia di build internal khusus Rewarded.** Satu reward yang terkonfirmasi membuka satu aset premium pilihan pengguna selama 24 jam sejak konfirmasi. Aset lain tetap terkunci. Contohnya, akses yang dimulai Senin pukul 15.30 berakhir Selasa pukul 15.30 di zona waktu yang sama.

- Tampilkan pratinjau dan tombol **Tonton iklan untuk membuka aset ini selama 24 jam**. Selama akses aktif, tampilkan sisa waktu dan izinkan pemakaian berulang di beberapa proyek tanpa iklan tambahan.
- Kaitkan reward dengan aset yang dipilih sebelum iklan dimulai. Menutup iklan tanpa konfirmasi reward tidak memberi akses. Proses konfirmasi yang sama sekali saja, termasuk jika diterima setelah iklan ditutup.
- Setelah masa akses berakhir, penggunaan baru memerlukan reward baru. Aset yang sudah diterapkan tetap bisa diedit dan diekspor di proyek tersebut. Terapkan skema ini hanya pada aset dengan lisensi yang mendukungnya.
- [x] Tes otomatis dengan jam dan penyimpanan simulasi mencakup dua aset, akun berbeda, penggunaan berulang, pembacaan ulang, kegagalan, konfirmasi terlambat atau ganda serta batas tepat 24 jam.
- [ ] Verifikasi di perangkat setelah mengaktifkan pengujian. Buka ulang aplikasi dan proyek, uji pembatalan, lalu verifikasi ekspor sesudah kedaluwarsa.

#### Uji di editor

1. Dari folder Android gunakan `.\gradlew.bat :app:assembleRelease -PngeklipRewarded=true -PreactNativeArchitectures=arm64-v8a`. Flag ini terpisah dari `ngeklipAdsTest`. Build reguler tidak menampilkan stiker beriklan dan tetap menyediakan semua stiker gratis.
2. **Sebelum menonton, daftarkan HP dan aktifkan pengujian untuk Rewarded di [LevelPlay → Test devices](https://docs.unity.com/en-us/grow/levelplay/platform/get-started/integration-testing).** Pilihan Test di panel Integration Test Suite tidak berlaku di editor. Permintaan SDK biasa bisa menghasilkan iklan nyata. Jangan sebarkan APK internal ini.
3. Buka **Aset kreator → Stiker**. Periksa pratinjau CLUTCH dan GGWP, pilih satu, lalu tekan **Buka 24 jam**. Hanya setelah konfirmasi pengguna, aplikasi memulai SDK dan meminta iklan. Jika tidak tersedia, pilih stiker gratis atau coba lagi nanti.
4. Setelah [konfirmasi reward](https://docs.unity.com/en-us/grow/levelplay/sdk/android/rewarded-ads-integration), ketuk **Pakai**. Gambar menjadi PNG lokal milik proyek. Tidak ada pemeriksaan ulang akses pada saat memutar atau mengekspor gambar yang sudah dipasang.

Akses tersimpan per akun di perangkat, dengan ruang lokal terpisah untuk tamu. Waktu mengikuti jam perangkat. Sinkronisasi lintas perangkat, validasi server, verifikasi Nova dan kebijakan privasi produksi masih perlu diselesaikan sebelum peluncuran.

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
