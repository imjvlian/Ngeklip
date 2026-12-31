# Katalog audio Ngeklip

Katalog ini terpisah dari Myinstants. Belum ada penerbitan daring. Folder kerja lokal berada di `dist/catalog-review/` dan diabaikan Git. Simpan salinan bukti asli di penyimpanan internal sebelum membersihkan folder dist.

## 25B · Dengarkan kandidat

Jalankan `npm run catalog:drafts`, lalu buka `dist/catalog-review/review.html` di browser. Halaman memutar WAV lokal, bisa difilter dan menghasilkan `shortlist.json` lewat tombol Unduh daftar pilihan. Generator tidak menimpa WAV yang sudah berubah. Hasil terdiri dari 16 jenis suara dengan empat karakter nada dan tiga variasi durasi atau pantulan per jenis. Delapan efek yang sudah ada di aplikasi tidak disalin ke katalog daring.

## 25C · Pilih dan tinjau

Mulai dari 24 SFX yang mudah dibedakan pada speaker HP dan enam musik tanpa vokal yang menyisakan ruang untuk ucapan. Periksa volume saat dicampur dengan narasi, awal dan akhir loop serta kemiripan antarvariasi. Jumlah berikut adalah target, bukan hasil peninjauan.

| Paket | Beta | Target total |
| --- | ---: | ---: |
| Antarmuka, transisi, benturan, gaming | 6 per kelompok | 48 per kelompok |
| Delapan SFX bawaan | Sudah di aplikasi | 8 |
| Musik komedi, tegang, kemenangan, santai, aksi, pembuka | 1 per kelompok | 5 per kelompok |

### Arahan produksi 30 musik

Lima ide di setiap baris adalah brief untuk karya baru. Dahulukan kolom pertama untuk beta. Belum ada musik yang disetujui untuk distribusi.

| Kelompok | Beta | Ide 2 | Ide 3 | Ide 4 | Ide 5 |
| --- | --- | --- | --- | --- | --- |
| Komedi | Marimba dan bas pendek | Pizzicato ringan | Perkusi benda kecil | Funk canggung | Synth pantul |
| Tegang | Detak pelan | Drone rendah | Denyut terputus | Tekstur malam | Hitung mundur |
| Kemenangan | Akor synth cerah | Brass singkat | Perkusi arena | Retro arcade | Gitar optimistis |
| Santai | Piano elektrik hangat | Gitar nilon | Ambient hujan | Jazz lembut | Pad lapang |
| Aksi | Bas elektronik | Drum patah | Perkusi cepat | Rock ritmis | Synth balapan |
| Pembuka | Ketukan minimal | Intro podcast | Kilau digital | Perkusi sinematik | Sapuan dan bas |

### Menyiapkan paket

1. Salin daftar pilihan ke `dist/catalog-review/approved.json`. Hapus entri yang belum disetujui. Beri nomor `revision` yang meningkat untuk tiap penerbitan. Naikkan `version` aset jika audionya berubah.
2. Untuk menambahkan musik milik sendiri atau berizin, ikuti struktur satu entri `candidates.json`, pilih `type` bernilai `music` dan isi metadata sebenarnya. Simpan WAV sebagai `<id>.wav` di sebelah approved.json. Gunakan ID huruf kecil, angka dan tanda hubung sepanjang 1–48 karakter. Format yang diterima adalah WAV PCM 16-bit kanonis dengan header 44 byte, mono atau stereo, 16–48 kHz, maksimal 24 MiB dan 10 menit. Hitung SHA-256 file akhir dengan `(Get-FileHash -Algorithm SHA256 -LiteralPath 'nama.wav').Hash.ToLowerInvariant()`.
3. Isi `creator`, `source`, `license` (Ngeklip Originals, CC0-1.0 atau Licensed), `reviewer`, `reviewedOn` (YYYY-MM-DD) dan `evidence` berupa referensi bukti internal. Periksa komposisi, rekaman, sampel dan izin pihak terkait. Gunakan `true` hanya untuk hak dan status yang sudah dikonfirmasi. Paket awal hanya menerima aset yang boleh dihosting, disimpan offline, diedit dan diekspor secara komersial oleh pengguna di seluruh dunia tanpa batas waktu atau kewajiban kredit. Cek pula status klaim. Skrip memvalidasi deklarasi dan berkas. Peninjau tetap harus menilai bukti.
4. Jalankan `npm run catalog:pack`. Perintah gagal jika deklarasi tidak lengkap, isi berubah, audio duplikat, atau revisi sudah terpakai. Periksa folder baru `release-<revision>/`. Maksimal 500 entri dan 256 KiB JSON untuk satu katalog.

## 25D · Penyimpanan HTTPS

Pilih satu lokasi baca publik, misalnya bucket khusus Supabase Storage atau domain Cloudflare R2. Hak tulis hanya untuk pengelola. Pengunjung yang mengetahui alamat file dapat mengunduh berkas mentah. Jangan gunakan alur publik ini untuk aset yang membutuhkan kontrol akses.

1. Unggah hanya isi folder rilis. Unggah `audio/<sha256>.wav` terlebih dahulu, kemudian `catalog.json`. Hindari pengalihan URL. Gunakan cache panjang untuk WAV dan validasi ulang JSON saat diminta. Jangan unggah folder kurasi, persetujuan maupun bukti internal.
2. Di `.env.local`, tetapkan `EXPO_PUBLIC_NGEKLIP_CATALOG=https://cdn.example.org/ngeklip/` dengan alamat sebenarnya. Ini URL dasar publik, tanpa kunci atau token. Buat APK dengan modul Android terbaru setelah mengubah URL. Revisi katalog di alamat yang sama tidak membutuhkan APK baru.
3. Buka **Audio → Tambah → Pustaka suara → Katalog**. Uji pencarian, favorit, putar, simpan, pakai, tutup aplikasi, buka kembali proyek tanpa internet dan ekspor. Pratinjau menyimpan satu file sementara. **Simpan** membuat salinan di Musik saya atau Impor perangkat. **Pakai** membuat salinan proyek yang terpisah.
4. Untuk menarik aset, hilangkan entri dari revisi berikutnya dan hentikan distribusi WAV jika diperlukan. Setelah katalog diperbarui, aplikasi menolak pemakaian baru dari salinan pustaka yang ditarik. Perangkat offline mungkin masih memakai data lama. Periksa hak proyek lama dan tawarkan pengganti secara terpisah.
