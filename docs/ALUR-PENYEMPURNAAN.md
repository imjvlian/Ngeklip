# Alur penyempurnaan Ngeklip

2 Januari 2027 · Rencana riset dan validasi produk

**Tujuan utama** — Kurangi waktu yang dibutuhkan kreator Indonesia untuk mengubah satu rekaman panjang menjadi beberapa klip yang layak diunggah dari HP Android, termasuk perangkat RAM 4 GB.

Dokumen ini mengatur urutan evaluasi. [Roadmap](../ROADMAP.md) tetap mencatat progres implementasi dan seluruh cakupan [spesifikasi v1.3](Ngeklip_Technical_Specification_v1.3.md) tetap berlaku. Tahap 27A–H di bawah adalah usulan. Selama fase riset, hasil kerja berupa temuan, rancangan alur, dan keputusan prioritas. Perubahan aplikasi menunggu keputusan setelah riset.

## 1. Perjalanan kreator yang dituju

1. **Pilih sumber.** Buka rekaman lokal atau tempel tautan. Tampilkan ketersediaan caption, estimasi proses dan data yang perlu dikirim sebelum persetujuan AI. Pertahankan jalur manual.
2. **Pilih momen.** Tampilkan alasan, durasi, dan konteks tiap kandidat. Putar beberapa detik sebelum dan sesudahnya. Geser batas agar pembuka dan inti cerita utuh. Lanjutkan bagian yang gagal tanpa mengulang hasil valid.
3. **Periksa komposisi.** Tampilkan sumber dan hasil 9:16 berdampingan atau bergantian. Tandai pemain, peserta, dan area permainan. Bila ragu, minta pengguna menunjuk area. Hindari menggandakan gameplay.
4. **Koreksi sekali.** Geser atau cubit kotak pada sumber. Pisahkan perubahan area sumber dari posisi lapisan di kanvas. Pilih cakupan satu adegan, seluruh klip, atau klip terpilih dengan susunan serupa.
5. **Gunakan ulang.** Simpan gaya proyek dan aturan posisi sebagai profil kreator. Periksa ulang saat resolusi, posisi kamera atau susunan peserta berubah. Pertahankan koreksi manual dan sediakan urungkan.
6. **Tinjau bersama.** Pilih beberapa klip, terapkan gaya, periksa subtitle dan area penting yang tertutup. Tampilkan lebih dulu klip yang perlu koreksi. Buka editor lengkap hanya bila diperlukan.
7. **Ekspor bertahap.** Render satu per satu di HP 4 GB. Simpan status per klip. Jika terputus, lanjutkan antrean tanpa menggandakan file yang sudah berhasil.

## 2. Titik awal dan paket pembanding

- [x] Pada versi `24de586`, pratinjau Gaming Facecam di Samsung SM-F721B menampilkan kamera pemain di 46% atas dan gameplay di 54% bawah selama pengamatan 14 detik dari klip 51,4 detik. Hasil ini hanya mencakup satu sumber.
- [ ] Verifikasi MP4 versi tersebut dan perangkat RAM 4 GB. Catat kasus wajah pecah saat diperbesar, termasuk ukuran area sumber sebelum diperbesar.
- [ ] Siapkan bahan sintetis atau berizin dengan penanda waktu dan jawaban acuan. Pisahkan bahan pengembangan dari bahan evaluasi. Gunakan sumber, durasi, dan target hasil yang sama saat membandingkan aplikasi.

| Paket | Variasi wajib | Hal yang diperiksa |
| --- | --- | --- |
| Gaming solo | Kamera di empat sudut, tengah sisi, berpindah, lalu hilang | Wajah benar, skor dan minimap terlihat, tidak ada kamera palsu |
| Gaming Squad | Pemain besar dan tujuh kamera kecil, satu orang muncul dua kali | Pemain diambil dari area yang benar dan deretan peserta utuh |
| Obrolan Discord | Pembicara besar, peserta di bawah, tanpa gameplay | Dua bidang sesuai sumber, tanpa lapisan permainan |
| Podcast | Studio dua orang dan konferensi, interupsi, kamera mati, berbagi layar, durasi lebih dari 120 detik | Giliran bicara sesuai acuan, fokus stabil, koreksi tersimpan |
| Livestream Indonesia | Minimal 30 menit, bahasa campuran, nama pemain, lelucon, jeda dan reaksi tanpa ucapan | Awal dan akhir utuh, istilah benar, tidak mengulang momen |
| Pemulihan | Koneksi putus, respons AI tidak valid, 429, aplikasi ditutup, ruang terbatas | Tahap valid tersimpan, bisa lanjut, biaya dan pengiriman data terkendali |

## 3. Riset sebelum implementasi

Urutan kerja dimulai dari R01 dan rancangan pengukuran R10. Berikutnya jalankan R02–R05 dengan bahan yang sama. Gunakan temuan itu untuk R06–R09, kemudian lengkapi R10 dan tetapkan prioritas. Centang setelah bukti dan keputusan tersedia.

| Cek | Pertanyaan | Bukti yang harus dihasilkan |
| --- | --- | --- |
| [ ] R01 · Kompetitor | Di langkah mana kreator kehilangan waktu? | Bandingkan perjalanan satu klip dan enam klip. Catat waktu, ketukan, koreksi, batas gratis, platform dan tanggal. Pisahkan klaim dokumentasi dari uji langsung. |
| [ ] R02 · Facecam | Kapan pemain tertukar dengan peserta Discord? | Tabel benar, salah, dan tidak terdeteksi per posisi. Sketsa koreksi pada sumber serta pilihan saat hasil meragukan. |
| [ ] R03 · Podcast | Kapan fokus perlu berpindah atau tetap lebar? | Bandingkan gerak bibir, indikator konferensi dan aktivitas suara dengan giliran bicara berlabel. Ukur salah pindah, jeda dan beban perangkat sesuai 24K. |
| [ ] R04 · Momen | Apakah klip mudah dipahami tanpa video panjang? | Dua penilai meninjau kandidat tanpa nama model. Catat konteks, pembuka, inti, duplikasi, batas waktu dan keberhasilan melanjutkan proses. |
| [ ] R05 · Subtitle | Kata apa yang paling sering dikoreksi? | Bandingkan transkrip acuan Indonesia dengan hasil lokal dan Groq bila diizinkan. Pisahkan kesalahan kata, nama, bahasa campuran dan waktu. Optimasi Whisper tetap ditunda. |
| [ ] R06 · Editor | Bisakah pengguna memperbaiki hasil tanpa mencari banyak menu? | Prototipe alur koreksi crop, menu transkrip di Teks dan penerapan gaya. Hitung salah ketuk dan waktu tugas pada layar kecil dalam dua tema. |
| [ ] R07 · RAM dan antrean | Bisakah enam proyek selesai tanpa kehilangan progres? | Rancang pengujian satu render aktif, pembatalan dan pemulihan. Bandingkan RAM puncak, suhu, durasi dan keberhasilan dengan tahap 26 pada perangkat yang sama. |
| [ ] R08 · Template | Bagian proyek mana aman dan berguna untuk digunakan ulang? | Daftar gaya, lapisan, animasi, transisi dan slot pengganti. Uji pemetaan ulang sumber. Kecualikan media pribadi, kunci dan identitas akun dari template bersama. |
| [ ] R09 · Pendapatan | Bagaimana menjaga alur ekspor beruntun tetap nyaman? | Ikuti [rencana Unity Ads melalui LevelPlay](MONETISASI.md). Uji satu reward untuk satu aset selama 24 jam dan ekspor proyek setelah akses berakhir. Bandingkan satu dan enam ekspor dengan iklan uji, iklan tidak tersedia dan Nova. Ukur gangguan, RAM dan biaya. Pertahankan render lokal tanpa kredit. Frekuensi iklan antrean perlu keputusan. |
| [ ] R10 · Beta | Apakah hasil lebih cepat disiapkan dan tetap layak tayang? | Skenario tes tertutup, kriteria penerimaan, daftar masalah berdasarkan dampak dan keputusan lanjut atau ulang per tahap. |

### Referensi pembanding awal

- [Eklipse mobile](https://eklipse.gg/help/how-to-edit-clips-eklipse-mobile-app/) dan [penerapan template ke beberapa klip](https://eklipse.gg/help/how-to-apply-a-custom-shorts-template-to-all-clips/) untuk alur gaming dan penggunaan ulang.
- [OpusClip](https://help.opus.pro/docs/article/apply-the-layouts) dan [Riverside](https://riverside.com/magic-clips) untuk susunan per adegan dan pembicara aktif.
- [CapCut](https://www.capcut.com/tools/ai-long-video-to-short-video) dan [VN](https://play.google.com/store/apps/details?id=com.frontrow.vlog) untuk perjalanan dari klip ke editor.
- [Mager Klip](https://klip.mageran.ai/id/about), [KlipDong](https://klipdong.id/) dan [CheatClip](https://cheatclip.johansa.com/) untuk alur tautan, gaya subtitle dan pilihan AI. Periksa ulang ketersediaan fitur serta paket saat pengujian.

## 4. Keputusan setelah riset

Prioritaskan kehilangan data, kebocoran informasi, tagihan tak terduga, aplikasi tertutup dan ekspor rusak. Untuk pekerjaan lain, urutkan berdasarkan banyaknya pengguna terdampak, menit koreksi yang dapat dihemat, kekuatan bukti dan biaya pengembangan. Jika bukti lemah, uji prototipe dulu.

| Urutan usulan | Hasil yang dituju | Syarat sebelum lanjut |
| --- | --- | --- |
| [ ] 27A–C · Gaming Facecam, Squad dan Discord | Verifikasi tiga layout yang sudah ada | Periksa masing-masing di pratinjau dan MP4, termasuk sumber tanpa kamera. Catat regresi per perangkat. |
| [ ] 27D · Koreksi visual | Perluas kontrol arah dan ukuran yang sudah tersedia ke kotak interaktif di sumber | Koreksi pemain, gameplay dan peserta secara terpisah. Urungkan, buka ulang dan ekspor memberikan posisi yang sama. |
| [ ] 27E–F · Podcast | Lanjutkan 24K untuk Studio lalu Konferensi | Uji interupsi, suara bersamaan dan kunci pembicara. Jika ragu, gunakan tampilan bersama. |
| [ ] 27G · Saran template | Rekomendasikan susunan sesuai sumber dan profil kreator | Pengguna bisa menolak, mengganti atau mempertahankan koreksi. Uji pergantian layout di tengah rekaman. |
| [ ] 27H · Konsistensi | Ulangi seluruh paket setelah integrasi | Cocokkan frame awal, perubahan adegan dan akhir pada 720p dan 1080p. Periksa sinkronisasi audio, teks dan crop. |
| [ ] Berikutnya · Banyak klip | Terapkan satu gaya ke enam klip terpilih dan ekspor berurutan | Hanya proyek terpilih berubah. Klip gagal dapat diulang sendiri. Proyek lama dan hasil ekspor yang sukses tetap utuh. |
| [ ] Beta tertutup | Uji bersama kreator gaming dan podcast | Tinjau hasil R10, [monetisasi](MONETISASI.md), [hak aset](PUSTAKA-KREATOR.md) dan pemeriksaan rilis di roadmap. |

Uji ekspor sejak setiap tahap. Jika R01 menunjukkan koreksi berulang menyita waktu terbesar, majukan uji penerapan gaya ke banyak klip tepat setelah 27D. Jika masalah utama ada pada konteks, dahulukan perbaikan batas momen dari R04.

## 5. Cara menilai hasil

**Ukuran utama** — Waktu dari sumber dipilih hingga enam MP4 dinilai layak unggah. Pisahkan waktu kerja pengguna dari waktu tunggu AI, unduhan dan render. Jika kurang dari enam yang layak, tulis jumlah aktual dan alasan penolakan. Jangan menghitungnya sebagai tugas selesai.

Klip layak bila konteks dan akhir utuh, subjek benar, bagian penting terlihat, subtitle tidak mengubah makna, serta audio dan gambar sinkron. Simpan perbedaan penilaian untuk ditinjau.

**Target awal untuk divalidasi setelah R01**

- [ ] Kurangi median waktu kerja pengguna setidaknya 30% dibanding versi awal pada tugas enam klip dengan mutu setara atau lebih baik.
- [ ] Pada kedua kelas perangkat, ulangi tugas tiga kali per versi. Gunakan APK tanpa Metro dan catat versi, RAM, model AI, jaringan, resolusi dan kondisi awal. Pisahkan hasil OPPO 4 GB dan Samsung.
- [ ] Tidak ada proyek hilang, ekspor ganda, penggunaan model berbayar tanpa pilihan pengguna atau pengiriman media di luar persetujuan.
- [ ] Semua tugas yang gagal bisa dilanjutkan dari tahap valid terakhir. Tinjau kegagalan sebelum memperluas beta.

### Lembar hasil per percobaan

| Versi, HP, paket, putaran | Layak / target | Kerja / tunggu | Koreksi dan penyebab | RAM puncak | Keputusan |
| --- | --- | --- | --- | --- | --- |
| Belum diukur | — | — | — | — | — |

Catat ringkasan pengukuran tanpa kunci, media pribadi atau respons AI mentah. Gunakan ID bahan uji. Hindari pencatatan permanen di aplikasi.

**Langkah pertama** — Jalankan R01 pada satu rekaman gaming berizin. Ukur pembuatan satu klip dan enam klip dengan gaya yang sama. Tandai langkah yang berulang dan gunakan temuannya untuk memilih prototipe pertama.
