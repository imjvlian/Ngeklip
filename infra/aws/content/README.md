# Ngeklip · Konten beta

Stack `ngeklip-content-beta` di Sydney berdiri sendiri. API pengembangan bersama, akun Supabase, dan media pribadi tidak dipindahkan. S3 hanya memberikan CloudFront akses baca ke awalan `public/`. Semua objek di sana dapat diunduh siapa pun melalui CDN. Jangan simpan kunci, bukti lisensi, aset berbayar, atau unggahan pengguna di awalan itu.

## Menjalankan admin

Gunakan Node 24, AWS CLI v2 dengan profil `ngeklip-dev` dan sesi login yang aktif. Jalankan `npm run admin` di root repo, lalu buka http://127.0.0.1:4387. Hentikan dengan Ctrl+C. Jangan buka port ke jaringan atau memakai tunnel. Pengguna lokal yang dapat mengakses port bisa memakai hak proses untuk mengubah konfigurasi. Jalankan hanya pada komputer tepercaya. Untuk operasi harian gunakan profil yang dibatasi ke DescribeStacks serta baca dan tulis config.json dan baca catalog.json di stack ini.

- Dashboard lokal membaca kondisi asli S3. Versi baru diterbitkan dengan syarat ETag belum berubah. Jika terjadi konflik, muat ulang. Untuk membatalkan perubahan, terbitkan kembali nilai lama sebagai revisi baru.
- Pengumuman hanya berupa teks. Tombol AI menjeda analisis baru dari formulir YouTube. Tombol iklan hanya mengizinkan kemampuan yang sudah ada pada APK khusus. Tidak memasang SDK, memulai iklan, mengubah paket, atau menghapus hak stiker.
- Beranda meminta [konfigurasi](https://dpd2xkfqsdzq0.cloudfront.net/public/config.json) saat mendapat fokus, maksimal sekali per lima menit per sesi. Cache CDN untuk JSON 60 detik. Saat offline aplikasi memakai konfigurasi valid terakhir atau nilai bawaan. Kontrol ini tidak cocok untuk pemblokiran darurat yang harus langsung berlaku.
- Dashboard menampilkan [katalog](https://dpd2xkfqsdzq0.cloudfront.net/public/catalog.json). Gunakan proses persetujuan lisensi yang sama dengan katalog lama. Setelah meninjau semua aset dan revisi di `dist/catalog-review/approved.json`, jalankan `npm run aws:catalog`. WAV diperiksa sebelum manifest baru diterbitkan. Penarikan dari manifest tidak menghapus objek yang telah diterbitkan. Jika harus ditarik sepenuhnya, hapus objek S3 yang bersangkutan dan invalidasi jalurnya di CloudFront.
- Setelah katalog siap, tetapkan `EXPO_PUBLIC_NGEKLIP_CATALOG=https://dpd2xkfqsdzq0.cloudfront.net/public/` saat membangun APK. Selama katalog AWS kosong, pertahankan URL katalog yang lama.

## Pusat kendali AWS-06

- **Aplikasi** menampilkan pratinjau teks dan ringkasan perubahan. Pemeliharaan mengisi pesan dan mematikan tiga sakelar dalam pratinjau. Catat nilai awal sebelum menerbitkan. Untuk mengakhiri pemeliharaan, kembalikan sakelar sesuai kebutuhan, hapus atau ganti pesan dan terbitkan revisi berikutnya. Info pembaruan memakai pengumuman yang sama untuk semua versi. Aplikasi tidak memaksa pengguna memperbarui APK.
- **Pengguna** hanya meminta data saat tombol Muat akun ditekan. Untuk mengaktifkannya, pasok NGEKLIP_ADMIN_SUPABASE_URL dan NGEKLIP_ADMIN_SUPABASE_KEY melalui lingkungan proses Node di komputer tepercaya. Gunakan kredensial admin proyek Ngeklip khusus server. Jangan gunakan EXPO_PUBLIC, menyimpan kunci di repo, atau memasukkannya di browser. [Supabase Admin](https://supabase.com/docs/reference/javascript/auth-admin-listusers) membaca akun per halaman. Panel hanya menerima delapan karakter awal ID, tanggal daftar, status, indikator masuk 30 hari dan penanda Nova dari app_metadata. Pengguna anonim dilewati. Batas pembacaan 50 halaman dengan 200 akun per halaman. Pengelolaan akun dilakukan di konsol Supabase. Jumlah Nova belum menunjukkan pelanggan berbayar terverifikasi.
- **Biaya AWS** menggunakan [status paket](https://docs.aws.amazon.com/cli/latest/reference/freetier/get-account-plan-state.html), metrik Free Tier dan anggaran bulanan USD dari profil yang sama. Izinkan freetier:GetAccountPlanState, freetier:GetFreeTierUsage dan budgets:ViewBudget untuk tampilan lengkap. Data kosong tidak dianggap sebagai biaya nol. Nilai mencakup seluruh akun AWS.
- **Simulasi Nova** memakai data sintetis di memori. Lihat [panduan Nova](../nova/README.md).

Jalankan `node --test tests/admin-overview.test.mjs` untuk menguji data sintetis dan perubahan pratinjau tanpa menerbitkan konfigurasi.

## Pustaka kreator AWS-07

1. Buka **Aset** di panel lokal. Pilih jenis, akses, ID tetap, versi, nama, kategori, kreator dan lisensi. Simpan draf untuk memeriksa berkas. Draf dan bukti tinjauan disimpan di `~/.ngeklip/assets` pada komputer admin. Batasi akses ke komputer ini dan jangan membuka port admin ke jaringan.
2. Gunakan WAV PCM16 tanpa metadata, 16–48 kHz, satu atau dua kanal, maksimal 10 menit dan 24 MiB. Stiker memakai PNG tanpa metadata teks. GIF animasi harus memiliki lebih dari satu frame, maksimal 300 frame dan 6 detik. Batas kedua format gambar adalah 1280 piksel per sisi dan 4 MiB. Periksa hasil pratinjau sebelum menerbitkan.
3. Template memakai dokumen JSON `savedTemplateSchema` maksimal 256 KiB. Versi 1 untuk gaya teks, versi 2 untuk kombinasi edit dan versi 3 untuk tata letak proyek dengan slot pengganti. Pratinjau admin menampilkan ringkasan. Pastikan teks aman dibagikan karena isi template akan menjadi publik.
4. Pilih **Muat dari AWS** untuk memeriksa versi aktif. Lengkapi tinjauan hak distribusi, lalu pilih **Terbitkan** pada draf gratis yang tepat. Bukti wajib disimpan lokal. Aset Rewarded dan Nova hanya dapat disimpan sebagai draf sampai ada pengiriman privat dengan verifikasi akses.
5. Aset tersimpan berdasarkan SHA-256. Katalog audio memakai `catalog.json`, sedangkan `visual.json` dibuat saat stiker, GIF atau template pertama diterbitkan. Ganti aset dengan menaikkan nomor versi. Penulisan manifest memeriksa ETag. Jika terjadi konflik, periksa ulang versi sebelum mencoba lagi. Unggahan objek dapat berhasil sebelum penulisan manifest gagal. Tombol **Tarik** mengeluarkan item dari daftar. Berkas publik dan salinan yang sudah digunakan tetap ada.
6. Pasang build dengan modul Android AWS-07 untuk mengakses katalog visual. Buka Stiker atau GIF di editor, atau pilih **Cari template daring** lalu simpan ke Template Saya. Katalog audio Ngeklip memakai CloudFront. Jika URL audio lama dikonfigurasi, pustaka itu tetap tersedia lewat **Katalog lainnya**. Penambahan aset dengan format yang didukung berikutnya tidak memerlukan build ulang.

Jalankan `node --test tests/admin-assets.test.mjs` untuk menguji berkas contoh dan penyimpanan simulasi tanpa menerbitkan apa pun.

## Infrastruktur

Jalankan `./infra/aws/content/deploy.ps1` untuk validasi. Tambahkan `-Deploy` hanya untuk menerapkan perubahan. `node infra/aws/content/storage.mjs init` membuat JSON awal jika belum ada. Stack memakai CloudFront berdasarkan pemakaian. Anggaran AWS memberi peringatan dan tidak menghentikan layanan. Pantau kredit dan tanggal akhir paket melalui Billing. Tidak ada pencatatan akses CDN di stack ini.

Untuk menonaktifkan, hentikan penggunaan URL tersebut di aplikasi, lalu hapus stack konten terpisah. Bucket dipertahankan sehingga penyimpanan tetap dapat dikenai biaya. Setelah memeriksa cadangan dan kebutuhan rollback, bersihkan seluruh versi dan penanda penghapusan sebelum menghapus bucket secara terpisah.
