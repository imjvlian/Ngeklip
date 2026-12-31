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

### Aturan iklan

- Pastikan file tersimpan dan tersedia walau iklan gagal. Lewati jika offline, iklan belum siap, ekspor gagal atau dibatalkan, atau pengguna Nova. Jangan tampilkan iklan di tengah penyuntingan, analisis atau render.
- Evaluasi satu kali per hasil pada jeda alami. Jika ekspor selesai di latar belakang, jangan memunculkan iklan tiba-tiba saat pengguna kembali. Hindari pemicu ganda dari layar yang dibuka ulang.
- Bila memakai AdMob, batasi frekuensi hingga maksimal satu interstitial per dua tindakan pengguna. Jangan menghitung setiap file dalam batch sebagai tindakan terpisah. Usulan untuk batch adalah satu kesempatan setelah seluruh antrean selesai. [Pedoman AdMob](https://support.google.com/admob/answer/6201362?hl=en).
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

Pertimbangkan Google AdMob, mediasi iklan dan Google Play Billing. Tinjau kebijakan aktual, persetujuan privasi, verifikasi dan pemulihan pembelian sebelum rilis. Pembelian supporter dalam spesifikasi tetap ada di backlog sampai hubungan dengan Founder dan Nova diputuskan.

Untuk paket aset lihat [riset pustaka kreator](PUSTAKA-KREATOR.md).
