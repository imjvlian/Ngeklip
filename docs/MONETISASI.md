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

Jaringan iklan pilihan Ngeklip adalah **Unity Ads**. Rencana integrasi menggunakan Unity LevelPlay di modul Android Kotlin sesuai [panduan mediasi Unity](https://docs.unity.com/en-us/grow/ads/mediation/unity-ads-in-mediation). Mulai dengan Unity Ads saja. LevelPlay menangani inisialisasi jaringan. Hindari memanggil SDK Unity Ads langsung secara paralel.

- [ ] Sebelum mendaftar, cocokkan ID rilis Android `com.devbyjvlian.ngeklip` di konfigurasi Expo, APK/AAB hasil build dan Google Play. APK uji lama memakai ID berbeda. Pertahankan instalasi lama sampai pemindahan proyek lokal terverifikasi.
- [ ] Daftarkan aplikasi Android `com.devbyjvlian.ngeklip` di LevelPlay, hubungkan [jaringan Unity Ads](https://docs.unity.com/en-us/grow/levelplay/sdk/android/networks/guides/unity-ads) dan buat satu unit [interstitial](https://docs.unity.com/en-us/grow/levelplay/sdk/android/interstitial-integration) untuk jeda setelah ekspor.
- [ ] Siapkan App Key dan Interstitial Ad Unit ID LevelPlay untuk konfigurasi Android. Simpan kredensial administrasi di luar aplikasi dan repo. Jika konfigurasi kosong, ekspor tetap berjalan tanpa iklan.
- [ ] Periksa status Nova dan persyaratan privasi sebelum inisialisasi. Lewati iklan bila status belum jelas. Periksa kembali kelayakan dan kesiapan iklan saat file berhasil disimpan. Jangan kirim isi proyek, judul, tautan sumber atau kunci AI ke SDK.
- [ ] Verifikasi adapter dan iklan uji dengan [LevelPlay Integration Test Suite](https://docs.unity.com/en-us/grow/levelplay/sdk/android/integration-test-suite) pada APK tanpa Metro. Uji alur ekspor aplikasi secara terpisah di OPPO 4 GB dan Samsung. Ukur RAM serta waktu sampai file tersedia dengan dan tanpa SDK.
- [ ] Sebelum produksi, periksa deklarasi data, konfigurasi jaringan, batas frekuensi dan penonaktifan mode uji. Pastikan tidak ada tayangan produksi selama pengembangan.

### Aturan iklan

- Pastikan file tersimpan dan tersedia walau iklan gagal. Lewati jika offline, iklan belum siap, ekspor gagal atau dibatalkan, atau pengguna Nova. Jangan tampilkan iklan di tengah penyuntingan, analisis atau render.
- Evaluasi satu kali per hasil pada jeda alami. Jika ekspor selesai di latar belakang, jangan memunculkan iklan tiba-tiba saat pengguna kembali. Hindari pemicu ganda dari layar yang dibuka ulang.
- Usulan untuk ekspor beruntun adalah satu kesempatan setelah seluruh antrean selesai. Evaluasi dampaknya lewat R09 sebelum menentukan frekuensi produksi.
- Selama pengujian gunakan simulasi atau iklan uji. Ukur ekspor berhasil, tayangan dan pengguna yang kembali secara agregat tanpa mengumpulkan isi proyek.

## Usulan yang belum diputuskan

| Urutan | Produk | Opsi yang perlu divalidasi |
| --- | --- | --- |
| Rilis | Nova | Rp19.000/bulan, Rp149.000/tahun, atau Rp299.000 sekali bayar untuk Founder terbatas. Uji minat dan biaya sebelum menjanjikan akses seumur hidup. |
| Rilis | Manfaat tambahan Nova | Ekspor 2K/4K, batch lebih besar, efek dan transisi eksklusif, templat, preset dan font lanjutan, Brand Kit, akses awal. |
| Setelah rilis | Iklan opsional | Rewarded untuk akses sementara, iklan native di eksplorasi templat dan templat bersponsor berlabel. Tentukan apakah semua format ditiadakan untuk Nova. |
| Setelah rilis | Nova AI | Kredit untuk layanan yang dibiayai Ngeklip, misalnya clipping, transkripsi, terjemahan, dubbing, narasi, penghapusan latar, metadata dan thumbnail. Tampilkan biaya sebelum permintaan. |
| Komunitas | Marketplace | Templat, animasi, LUT, grafis, intro, outro, musik dan SFX. Simulasi pembagian 75% kreator dan 25% Ngeklip. Definisikan dasar pembagian, biaya platform, pajak dan pengembalian dana sebelum peluncuran. |
| Lanjutan | Brand Kit | Logo, warna, font, intro dan outro per channel serta preset ekspor. |
| Lanjutan | Nova Cloud | Kuota penyimpanan, sinkronisasi, backup, riwayat versi, kolaborasi dan render cloud. Hitung biaya terpisah dari paket seumur hidup. |
| Jangka panjang | Ngeklip Studio | Tim, aset bersama, persetujuan karya, beberapa channel, automasi dan API untuk agensi. |

Pertimbangkan Google Play Billing untuk pembelian. Tinjau kebijakan aktual, persetujuan privasi, verifikasi dan pemulihan pembelian sebelum rilis. Pembelian supporter dalam spesifikasi tetap ada di backlog sampai hubungan dengan Founder dan Nova diputuskan.

Untuk paket aset lihat [riset pustaka kreator](PUSTAKA-KREATOR.md).
