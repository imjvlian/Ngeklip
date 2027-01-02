# AWS-09 · Statistik beta

Stack `ngeklip-metrics-beta` berada di Sydney, terpisah dari API pengembangan dan penyimpanan konten. Dashboard lokal membaca tabel melalui profil `ngeklip-dev`. Buka **Statistik** untuk melihat hari ini, tujuh hari atau tiga puluh hari berdasarkan waktu penerimaan di Jakarta. Tampilan ini menghitung proses yang dilaporkan. Jumlah pengguna unik, rasio gagal dan tingkat retensi tidak dapat dihitung dari data ini.

## Pilihan dan batas data

- Pada build yang memuat AWS-09, buka **Pengaturan → Privasi dan penggunaan**. Statistik penggunaan dan laporan kegagalan perlu diaktifkan secara terpisah. Pengaturan lama tidak mengaktifkan keduanya.
- Aplikasi mengelompokkan hitungan impor galeri, analisis YouTube, transkripsi lokal atau daring, serta ekspor yang teramati oleh panel. Penutupan aplikasi atau panel sebelum hasil tersedia dapat menyebabkan hitungan hilang. Tidak ada pengumpulan laporan crash mentah.
- Aplikasi menampung maksimal 100 hitungan per jenis per kelompok di memori. Pengiriman dicoba setiap 15 menit atau saat aplikasi ke latar belakang, dengan jarak minimal satu menit. Tidak ada antrean persisten atau pengiriman ulang otomatis. Mematikan pilihan membersihkan kategori tersebut dan mencoba membatalkan pengiriman yang sedang berjalan. Data yang sudah diterima tidak bisa dipisahkan kembali per orang.
- Isi permintaan hanya memuat kunci yang ditentukan di `src/usage.ts` dengan bilangan bulat 1–100. Alamat IP dan header standar tersedia di tingkat jaringan. Handler tidak menyalinnya ke tabel. API Gateway tidak dikonfigurasi untuk mencatat akses dan peran Lambda hanya mendapat UpdateItem di tabel statistik.
- DynamoDB menambahkan hitungan secara atomik ke satu baris per tanggal. Masa berlaku disetel pada pukul 00.00 WIB setelah 30 hari penuh berikutnya. Dashboard membatasi tampilan ke 30 tanggal terakhir. [Penghapusan fisik TTL DynamoDB](https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/TTL.html) berjalan asinkron.

## Operasi

Jalankan `node --test tests/usage.test.mjs` untuk uji terisolasi. `node infra/aws/metrics/stack.mjs` memvalidasi template lewat AWS. Argumen `create` hanya untuk pembuatan awal ketika stack belum ada. Perintah itu membuat sumber daya yang dapat mengurangi kredit. Untuk lingkungan baru sesuaikan endpoint di `src/usage-client.ts` sebelum membangun aplikasi. Perubahan daftar kunci perlu diterapkan ke Lambda dan klien secara konsisten.

Endpoint POST publik hanya menerima JSON hingga 1.024 byte. Batas tahap API adalah satu permintaan per detik dengan burst tiga. Batas ini tidak menjamin keaslian laporan atau membatasi tagihan secara mutlak. Pantau biaya dan respons 429 sebelum memperluas beta. Jangan memakai data ini untuk penagihan, pemberian hak akses, atau pengambilan keputusan per akun. Akses baca dashboard membutuhkan cloudformation:DescribeStacks dan dynamodb:Scan. Tidak ada rute baca publik.

Untuk menghentikan penerimaan, nonaktifkan rute khusus statistik atau hapus stack setelah meninjau data yang akan hilang. Tabel tidak memiliki kebijakan retensi saat stack dihapus.
