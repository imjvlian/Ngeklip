# Ngeklip · Konten beta

Stack `ngeklip-content-beta` di Sydney berdiri sendiri. API pengembangan bersama, akun Supabase, dan media pribadi tidak dipindahkan. S3 hanya memberikan CloudFront akses baca ke awalan `public/`. Semua objek di sana dapat diunduh siapa pun melalui CDN. Jangan simpan kunci, bukti lisensi, aset berbayar, atau unggahan pengguna di awalan itu.

## Menjalankan admin

Gunakan Node 24, AWS CLI v2 dengan profil `ngeklip-dev` dan sesi login yang aktif. Jalankan `npm run admin` di root repo, lalu buka http://127.0.0.1:4387. Hentikan dengan Ctrl+C. Jangan buka port ke jaringan atau memakai tunnel. Pengguna lokal yang dapat mengakses port bisa memakai hak proses untuk mengubah konfigurasi. Jalankan hanya pada komputer tepercaya. Untuk operasi harian gunakan profil yang dibatasi ke DescribeStacks serta baca dan tulis config.json dan baca catalog.json di stack ini.

- Dashboard lokal membaca kondisi asli S3. Versi baru diterbitkan dengan syarat ETag belum berubah. Jika terjadi konflik, muat ulang. Untuk membatalkan perubahan, terbitkan kembali nilai lama sebagai revisi baru.
- Pengumuman hanya berupa teks. Tombol AI menjeda analisis baru dari formulir YouTube. Tombol iklan hanya mengizinkan kemampuan yang sudah ada pada APK khusus. Tidak memasang SDK, memulai iklan, mengubah paket, atau menghapus hak stiker.
- Beranda meminta [konfigurasi](https://dpd2xkfqsdzq0.cloudfront.net/public/config.json) saat mendapat fokus, maksimal sekali per lima menit per sesi. Cache CDN untuk JSON 60 detik. Saat offline aplikasi memakai konfigurasi valid terakhir atau nilai bawaan. Kontrol ini tidak cocok untuk pemblokiran darurat yang harus langsung berlaku.
- Dashboard menampilkan [katalog](https://dpd2xkfqsdzq0.cloudfront.net/public/catalog.json). Gunakan proses persetujuan lisensi yang sama dengan katalog lama. Setelah meninjau semua aset dan revisi di `dist/catalog-review/approved.json`, jalankan `npm run aws:catalog`. WAV diperiksa sebelum manifest baru diterbitkan. Penarikan dari manifest tidak menghapus objek yang telah diterbitkan. Jika harus ditarik sepenuhnya, hapus objek S3 yang bersangkutan dan invalidasi jalurnya di CloudFront.
- Setelah katalog siap, tetapkan `EXPO_PUBLIC_NGEKLIP_CATALOG=https://dpd2xkfqsdzq0.cloudfront.net/public/` saat membangun APK. Selama katalog AWS kosong, pertahankan URL katalog yang lama.

## Infrastruktur

Jalankan `./infra/aws/content/deploy.ps1` untuk validasi. Tambahkan `-Deploy` hanya untuk menerapkan perubahan. `node infra/aws/content/storage.mjs init` membuat JSON awal jika belum ada. Stack memakai CloudFront berdasarkan pemakaian. Anggaran AWS memberi peringatan dan tidak menghentikan layanan. Pantau kredit dan tanggal akhir paket melalui Billing. Tidak ada pencatatan akses CDN di stack ini.

Untuk menonaktifkan, hentikan penggunaan URL tersebut di aplikasi, lalu hapus stack konten terpisah. Bucket dipertahankan sehingga penyimpanan tetap dapat dikenai biaya. Setelah memeriksa cadangan dan kebutuhan rollback, bersihkan seluruh versi dan penanda penghapusan sebelum menghapus bucket secara terpisah.
