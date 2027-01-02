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
4. Pilih **Muat dari AWS** untuk memeriksa versi aktif. Lengkapi tinjauan hak distribusi, lalu pilih **Terbitkan** pada draf gratis yang tepat. Bukti wajib disimpan lokal. Untuk Rewarded dan Nova, aktifkan kontrol privat yang dijelaskan di bawah.
5. Aset tersimpan berdasarkan SHA-256. Katalog audio memakai `catalog.json`, sedangkan `visual.json` dibuat saat stiker, GIF atau template pertama diterbitkan. Ganti aset dengan menaikkan nomor versi. Penulisan manifest memeriksa ETag. Jika terjadi konflik, periksa ulang versi sebelum mencoba lagi. Unggahan objek dapat berhasil sebelum penulisan manifest gagal. Tombol **Tarik** mengeluarkan item dari daftar. Berkas publik dan salinan yang sudah digunakan tetap ada.
6. Pasang build dengan modul Android AWS-07 untuk mengakses katalog visual. Buka Stiker atau GIF di editor, atau pilih **Cari template daring** lalu simpan ke Template Saya. Katalog audio Ngeklip memakai CloudFront. Jika URL audio lama dikonfigurasi, pustaka itu tetap tersedia lewat **Katalog lainnya**. Penambahan aset dengan format yang didukung berikutnya tidak memerlukan build ulang.

Jalankan `node --test tests/admin-assets.test.mjs` untuk menguji berkas contoh dan penyimpanan simulasi tanpa menerbitkan apa pun.

## AWS-07B · Penyimpanan dan akses privat

Di **Aset**, aktifkan **Kelola penyimpanan privat** untuk melihat pilihan penyimpanan Rewarded dan Nova. Setelah peninjauan lisensi, periksa ID, versi, kategori akses dan tujuan sebelum mengonfirmasi. Gunakan **Muat dari AWS** untuk memeriksa daftar atau menarik item. Kontrol admin memerlukan izin baca dan tulis terbatas pada awalan konten privat. CloudFront hanya dapat membaca `public/*`. Berkas yang sebelumnya sudah publik tetap dapat diakses melalui alamat lama meskipun disalin ke penyimpanan privat.

- Manifest `private/catalog.json` menunjuk objek di `private/audio/` dan `private/visual/`. Tidak ada tautan objek yang diberikan ke klien. Penarikan menghentikan permintaan baru dari katalog. Objek dan salinan yang pernah diunduh tetap ada.
- **Simulasi Nova → Uji akses privat** menggunakan contoh template, sesi, tanda tangan dan penyimpanan di memori. Jalankan `node --test tests/private-assets.test.mjs` untuk menguji akses bersamaan, duplikasi, bukti salah, perubahan versi, penarikan dan kegagalan integritas.
- Modul `private-access.mjs` menyediakan fungsi server `privateApi` yang menerima konfigurasi server dan mengembalikan penangan Request/Response. Modul belum dipasang ke internet. Panel hanya menyediakan simulasi dan pengelolaan katalog. Jangan publikasikan panel.
- POST `/assets/list`, `/assets/ticket` dan `/assets/download` memerlukan Bearer Supabase. Tiket mengikat ID akun tersamarkan dengan ID, versi dan SHA-256 aset. Untuk unduhan, kirim identitas aset beserta token Play yang diverifikasi melalui [layanan Nova](../nova/README.md) atau tiket Rewarded terkonfirmasi. Nova juga dapat mengakses item Rewarded.
- GET `/assets/reward` memerlukan parameter userid, eventId, rewards, timestamp dan signature dari [callback LevelPlay](https://docs.unity.com/en-us/grow/levelplay/platform/settings/server-to-server-callback). Kontrak saat ini mengharuskan userid yang ditandatangani sama dengan tiket acak per iklan. Pastikan pemetaan ini pada perangkat uji sebelum aktivasi. Jangan mempercayai data tambahan yang tidak terikat tanda tangan. Rahasia harus khusus untuk aplikasi ini dan hanya ada di server.
- Server memeriksa isi objek lalu menandai tiket terpakai lewat penulisan bersyarat sebelum mengirim respons. Satu tiket hanya bisa memulai satu unduhan. Kegagalan setelah pengiriman dimulai masih dapat menghabiskan tiket. Sebelum rilis, tambahkan pemulihan transfer dan penerapan idempoten di editor agar satu penayangan memberikan tepat satu pemasangan. Hindari menyimpan template Rewarded sebagai template pribadi yang bisa digunakan berulang kali.
- Sebelum aktivasi, siapkan API HTTPS terpisah dengan batas ukuran, pembatasan permintaan, masa retensi tiket dan peristiwa, serta proteksi log. Gunakan adaptor S3 SDK dengan penulisan bersyarat dan hak minimum untuk server. Adaptor AWS CLI saat ini ditujukan untuk panel lokal. Uji latensi callback, Google Play dan integrasi klien Android. Belum ada perubahan pada alur iklan stiker bawaan.

## Infrastruktur

Jalankan `./infra/aws/content/deploy.ps1` untuk validasi. Tambahkan `-Deploy` hanya untuk menerapkan perubahan. `node infra/aws/content/storage.mjs init` membuat JSON awal jika belum ada. Stack memakai CloudFront berdasarkan pemakaian. Anggaran AWS memberi peringatan dan tidak menghentikan layanan. Pantau kredit dan tanggal akhir paket melalui Billing. Tidak ada pencatatan akses CDN di stack ini.

Untuk menonaktifkan, hentikan penggunaan URL tersebut di aplikasi, lalu hapus stack konten terpisah. Bucket dipertahankan sehingga penyimpanan tetap dapat dikenai biaya. Setelah memeriksa cadangan dan kebutuhan rollback, bersihkan seluruh versi dan penanda penghapusan sebelum menghapus bucket secara terpisah.

## AWS-08 · Notifikasi Android

Buka **Notifikasi** di panel lokal. Pilih pengumuman, pembaruan aplikasi atau promo, isi judul hingga 60 karakter dan pesan satu baris hingga 180 karakter. Pilih **Uji simulasi lokal**. Empat contoh penerima hanya memakai data sintetis. Jalankan `node --test tests/push.test.mjs` untuk memeriksa pilihan, validasi dan pengiriman tiruan.

- Build standar tidak menyertakan Firebase. Pilihan disimpan untuk perangkat ini. Preferensi promo lama tidak memicu langganan. Dengan Firebase aktif, Android meminta izin ketika pengguna mengaktifkan kategori. Penerima memeriksa pilihan lokal dan izin Android sebelum menampilkan pesan. Progres ekspor tetap memakai saluran terpisah.
- Untuk uji integrasi gunakan proyek Firebase khusus pengujian, daftarkan aplikasi dengan applicationId varian Android yang sebenarnya dan simpan google-services.json di luar repo. Atur `NGEKLIP_FIREBASE_ANDROID_JSON` ke jalur absolut berkas itu dan tambahkan `-PngeklipPush=true` ke Gradle. Modul mengambil konfigurasi klien saat kompilasi. Jangan memasukkan kredensial server ke aplikasi.
- Pengirim lokal memakai [FCM HTTP v1](https://firebase.google.com/docs/cloud-messaging/send/v1-api). Pada komputer tepercaya, berikan `NGEKLIP_FCM_PROJECT` dan `NGEKLIP_FCM_ACCESS_TOKEN` OAuth berumur pendek dengan izin pengiriman di lingkungan proses admin. Pengiriman sungguhan hanya tersedia ketika `NGEKLIP_FCM_SEND=1`. Jangan menyimpan token dalam repo atau memasukkannya ke browser. Mulai ulang panel tanpa ketiga variabel setelah pengujian.
- Pesan dikirim ke semua pelanggan topik ngeklip_news, ngeklip_updates atau ngeklip_promo pada proyek yang dipilih. Jangan gunakan topik untuk data pribadi. Gunakan pesan data dari panel agar aplikasi bisa memeriksa pilihan lokal. Jangan memakai pesan tampilan otomatis dari konsol. Tombol kirim memerlukan simulasi baru, persetujuan eksplisit dan jeda satu menit antarpermintaan. Pratinjau terbaru berlaku dua menit, satu kali dan hanya di memori proses. Firebase dapat menerima permintaan tanpa menjamin pesan sampai di HP.
- Uji perangkat dengan [panduan Firebase Android](https://firebase.google.com/docs/cloud-messaging/android/get-started). Periksa penolakan izin, pemilihan satu kategori, tampilan saat aplikasi di latar belakang, ketukan ke aplikasi, penonaktifan, dan progres ekspor. Verifikasi pengiriman nyata masih menunggu konfigurasi proyek dan perangkat uji.

## AWS-10 · Pemeriksaan sebelum rilis beta

Jalankan `npm run aws:audit` dari akar repo dengan profil ngeklip-dev atau pilih **Keamanan → Periksa sekarang** di panel lokal. CLI mengembalikan 0 jika semua sesuai, 2 jika ada hasil yang perlu ditinjau atau belum terverifikasi, dan 1 jika identitas atau stack tidak terbaca. Panel berbagi hasil selama satu menit di memori. Pemeriksaan tidak mengubah infrastruktur.

- [x] Periksa blok akses publik S3, kebijakan HTTPS, pembatasan CloudFront ke public/ dan versi objek.
- [x] Periksa rute statistik, batas eksekusi Lambda, izin UpdateItem pada satu tabel dan masa simpan DynamoDB.
- [ ] Verifikasi anggaran biaya bulanan akun maksimal US$10 dan dua peringatan biaya aktual US$1 dan US$5. Audit 2 Januari 2027 tidak mendapat rincian anggaran dan daftar notifikasi kosong. Periksa izin ViewBudget dan akun aktif di AWS Budgets sebelum membuat pengganti. Konfirmasikan penerima secara terpisah karena audit tidak membaca alamat email.
- [ ] Sebelum rilis umum, uji paket Android final, pembelian Google Play, validasi akses aset di server, pengiriman Firebase dan persetujuan pengguna di perangkat nyata.

Batas API statistik ditargetkan satu permintaan per detik dengan lonjakan tiga. [Pembatasan API Gateway](https://docs.aws.amazon.com/apigateway/latest/developerguide/http-api-throttling.html) dapat terlampaui dan [AWS Budgets](https://docs.aws.amazon.com/cost-management/latest/userguide/budgets-managing-costs.html) dapat terlambat melaporkan biaya. Endpoint publik menerima hitungan anonim sehingga angka tidak boleh menentukan pembayaran atau hak akses.

Panel hanya untuk komputer tepercaya di 127.0.0.1. Jangan membuka port melalui terowongan atau proxy publik. Header lokal tidak mengautentikasi proses lain di komputer. Panel membatasi empat permintaan data bersamaan dan satu operasi tulis. Jika mendapat HTTP 429, tunggu operasi sebelumnya selesai lalu muat ulang sebelum mencoba lagi.
