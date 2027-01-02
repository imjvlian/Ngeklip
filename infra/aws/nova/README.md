# Nova · Google Play

## Simulasi lokal

Jalankan `node infra/aws/nova/simulate.mjs` dengan Node 24 atau pilih **Jalankan simulasi** di [panel lokal](http://127.0.0.1:4387/) setelah menjalankan `node infra/aws/content/admin.mjs`. Panel juga memuat status AWS secara terpisah. Simulasi hanya memakai data contoh di memori dan tidak mengubah akun, iklan, konfigurasi AWS atau pembayaran. Jalankan `node --test tests/nova.test.mjs` untuk memeriksa hasil dan permintaan HTTP tiruan.

## Integrasi yang disiapkan

- Build standar tidak menyertakan SDK Billing. Modul Android dengan `-PngeklipBilling=true` hanya tersedia pada paket tujuan `com.devbyjvlian.ngeklip`. Paket pengembangan tetap `com.imjvlian.ngeklip`.
- Asumsi awal berupa satu paket bulanan otomatis tanpa penawaran tambahan. Android membaca harga lokal dari Play dan memeriksa ulang harga sebelum membuka pembayaran. ID produk dan paket dasar simulasi hanya contoh.
- Aplikasi memulihkan pembelian saat masuk dan kembali ke latar depan. Hak berlaku dalam sesi hingga tanggal kedaluwarsa yang diverifikasi. Jika memulai sesi tanpa jaringan, akses Nova menunggu verifikasi. Pemulihan saat ini memerlukan akun Google Play pembeli dan akun Ngeklip yang sama.
- Server menerima POST /nova/verify dengan Bearer sesi Supabase dan JSON `{"token":"…"}`. Fungsi `createHandler` menerima Request dan mengembalikan Response melalui handler yang dibuat. Sediakan URL Supabase, publicKey, product, base dan fungsi getGoogleToken untuk OAuth server. Token dan isi permintaan tidak boleh masuk log. Mode sandbox hanya untuk lingkungan pengujian terpisah.
- Status aktif, masa tenggang atau pembatalan dengan sisa waktu berlaku dapat memberikan Nova. Server mencocokkan akun, produk dan paket serta mengonfirmasi pembelian baru. Hasil simulasi tidak dapat mengaktifkan Nova di aplikasi.

## Sebelum mengaktifkan transaksi

- [ ] Daftarkan paket tujuan di Play Console dan buat produk, paket dasar bulanan serta akun penguji lisensi.
- [ ] Siapkan penyimpanan transaksi tahan lama, deduplikasi token dan konfirmasi, notifikasi perubahan langganan, rekonsiliasi serta penanganan pembatalan dan pengembalian dana.
- [ ] Pasang handler HTTPS dengan kredensial Google di server, pembatasan permintaan dan perlindungan log. Belum ada deployment.
- [ ] Atur EXPO_PUBLIC_NOVA_VERIFY_URL berupa https://domain/nova/verify, EXPO_PUBLIC_NOVA_PRODUCT dan EXPO_PUBLIC_NOVA_BASE pada varian uji. Jangan simpan rahasia di variabel publik.
- [ ] Uji dari jalur internal Google Play, termasuk transaksi tertunda, perpindahan akun, pemulihan, pembaruan, kedaluwarsa dan akses stiker. Tinjau informasi harga dan ketentuan sebelum rilis.

Rujukan Google meliputi [integrasi Android](https://developer.android.com/google/play/billing/integrate), [siklus langganan](https://developer.android.com/google/play/billing/lifecycle/subscriptions), [verifikasi](https://developers.google.com/android-publisher/api-ref/rest/v3/purchases.subscriptionsv2/get) dan [konfirmasi](https://developers.google.com/android-publisher/api-ref/rest/v3/purchases.subscriptions/acknowledge).
