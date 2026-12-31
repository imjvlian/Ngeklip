# Pustaka kreator Ngeklip

Rekomendasi untuk beta. Belum ada media yang diunduh, kontrak yang disepakati atau katalog yang diaktifkan. Periksa lisensi setiap item dan versi ketentuan sebelum distribusi.

## Pilihan untuk beta

Mulai dari koleksi kecil untuk klip gaming dan percakapan. Utamakan karya pesanan dengan perjanjian tertulis serta aset CC0 yang asalnya bisa ditelusuri. Aset yang sudah diunduh harus tetap bisa digunakan secara lokal sesuai lisensinya.

| Isi paket awal yang diusulkan | Cara mendapatkannya | Pemeriksaan sebelum terbit |
| --- | --- | --- |
| 6 musik instrumental untuk momen lucu, tegang, kemenangan, santai, aksi dan pembuka | Pesan dari produser lokal. Untuk warna retro, [33 Free Chiptune Loops dari hyperpixel](https://hyperpixel.itch.io/33-free-chiptune-loops) ditandai CC0 oleh pembuatnya. | Periksa hak komposisi, rekaman, penampil dan sampel. Pilih potongan yang bisa diulang serta tandai BPM dan ketukan pertama. |
| 24 efek suara untuk klik, notifikasi, benturan dan perpindahan | Kurasi [Interface Sounds](https://kenney.nl/assets/interface-sounds) dan [Impact Sounds](https://kenney.nl/assets/impact-sounds) dari Kenney. | Periksa berkas lisensi di paket. Samakan tingkat suara dan uji di atas narasi. |
| 12 ikon, stiker dan bingkai facecam | Gunakan [Game Icons](https://kenney.nl/assets/game-icons) dan desain Ngeklip sendiri. | Gunakan PNG transparan pada jalur gambar yang ada. Hindari logo game atau identitas merek tanpa izin. |
| 3 font untuk subtitle dan 5 templat | Pilih keluarga dengan lisensi SIL OFL, lalu buat gaya dan templat sendiri. | Sertakan pemberitahuan hak cipta dan lisensi tiap font. Periksa keterbacaan di pratinjau dan MP4. [FAQ SIL OFL](https://openfontlicense.org/ofl-faq/). |

Angka di atas adalah target kurasi. Paket awal gratis untuk Clipper dan Nova. Nilai jual Nova dapat berasal dari koleksi orisinal eksklusif, kurasi dan kemudahan kerja. Jangan menjanjikan eksklusivitas atas materi CC0.

## Hak yang perlu dibedakan

1. **Hak Ngeklip atas berkas sumber.** Pastikan izin untuk menyimpan di server, membuat pratinjau, mengonversi format, mengirim ke HP, menyimpan offline dan menyertakan dalam templat. Catat bila distribusi hanya diizinkan melalui CDN penyedia.
2. **Hak kreator atas video jadi.** Pastikan izin untuk memotong, mengulang, mencampur, menyinkronkan dengan video dan menerbitkan karya yang dimonetisasi. Periksa iklan berbayar, pekerjaan klien, negara dan platform tujuan secara terpisah.
3. **Hak sesudah langganan atau kontrak berakhir.** Minta kepastian tertulis tentang video yang sudah terbit, pembukaan proyek lama dan ekspor ulang. Ketiganya bisa memiliki ketentuan berbeda.

[CC0](https://creativecommons.org/publicdomain/zero/1.0/) memungkinkan penyalinan, perubahan dan distribusi komersial, tetapi tidak menyelesaikan hak merek dan privasi atau membuktikan pengunggah memegang hak. [Kenney](https://kenney.nl/support) mengonfirmasi aset di halaman asetnya CC0. [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) dapat dipertimbangkan setelah tersedia kredit yang memuat pencipta, sumber, tautan lisensi dan perubahan. Berikan teks kredit untuk disalin dan opsi menyertakannya dalam video. Hindari materi dengan hak komersial atau adaptasi yang tidak jelas selama beta.

Untuk stok foto dan B-roll, [Pexels](https://help.pexels.com/hc/en-us/articles/900005880463-What-are-the-Terms-and-Conditions) membatasi distribusi mandiri. Tunda sampai alur integrasi dan hak pengguna jelas. Jangan menyalin koleksi ke server atau menjual ulang file mentah hanya karena dapat diunduh gratis.

## Opsi API setelah beta

| Calon mitra | Kelebihan | Batas dan keputusan |
| --- | --- | --- |
| [Epidemic Sound API](https://www.epidemicsound.com/tools/api/) | Musik, SFX, pencarian, pratinjau dan dukungan pencegahan klaim lintas platform. | [Free hanya untuk prototipe dan pengujian](https://developers.epidemicsound.com/docs/plans/). Peluncuran komersial memerlukan Scale atau Custom. [Ketentuan cache](https://developers.epidemicsound.com/docs/caching/) menyebut 60 menit sebagai batas umum. Konfirmasi pengecualian untuk proyek tersimpan. |
| [Soundstripe API](https://www.soundstripe.com/api) | Lisensi di tingkat integrasi, pencarian dan pemutaran di editor. | [Panduan integrasi](https://docs.soundstripe.com/docs/integrating-soundstripes-content-into-your-application) mengharuskan akses API dari backend dan pengiriman konten melalui CDN mereka. URL kedaluwarsa. Minta cakupan offline dan harga tertulis. |

Untuk uji kelayakan Epidemic, [aturan kredit dan pelaporan](https://developers.epidemicsound.com/docs/report-usage/) menghitung 1.000 kredit untuk satu panggilan unduh musik yang sukses dan 100 untuk efek suara. Contoh 100 proyek yang masing-masing memerlukan satu unduhan musik dan dua SFX menghasilkan 120.000 kredit unduhan, sebelum pengulangan dan biaya lain. Ini satuan penyedia, terpisah dari kredit Nova AI. Periksa kewajiban pelaporan ekspor lokal sesuai paket. Bandingkan penawaran kedua vendor dengan harga paket karya pesanan untuk volume yang sama.

## Myinstants · Bagian tersendiri di Efek Suara

Tahap 24F menyediakan tiga sumber di **Audio → Tambah → Pustaka suara → Efek suara**, yaitu **Ngeklip Library**, **Myinstants** dan **Impor perangkat**. Tab Myinstants hanya membuka situs sumber dan menerima file lokal berizin dengan penanda asal. Pencarian dan pratinjau lokal terbatas pada file pengguna di tab tersebut.

Rencana integrasi katalog daring setelah akses API disetujui

- Batasi pencarian dan pratinjau di tab Myinstants pada hasil [API resmi](https://www.myinstants.com/api/v1/). Jangan salin hasilnya ke indeks Ngeklip Library atau gabungkan dengan pencarian sumber lain.
- Tampilkan logo, tulisan “Powered by Myinstants” dan atribusi pengguna atau sumber jika tersedia. Pertahankan penanda asal Myinstants ketika suara dipakai dalam proyek. Ikuti [ketentuan API](https://www.myinstants.com/en/api_terms_of_service.html).
- Saat beta tertutup, ajukan akses API dan konfirmasi izin untuk aplikasi beriklan, penyimpanan lokal, penyuntingan dan ekspor komersial. Periksa hak tiap suara sebelum mengaktifkan penggunaan di timeline dan ekspor. Akses API saja belum membuktikan hak penggunaan rekaman.

## Alur produk dan teknis

- **Audio → Musik / Efek suara** menampilkan kategori, pencarian, tempo, durasi, suasana, favorit dan pratinjau di atas video. Saat dipilih, masukkan item ke trek audio yang sudah mendukung trim, mixer, ducking dan Beat Sync. Tetap sediakan impor pribadi.
- **Visual → Aset** menampilkan stiker, bingkai dan overlay. **Teks → Gaya** menampilkan font beserta contoh kalimat. Templat mereferensikan ID dan versi aset sehingga tidak membagikan ulang sumber tanpa izin.
- Untuk beta gunakan katalog JSON berversi dan penyimpanan objek untuk aset yang boleh dihosting. Unduh sesuai permintaan. Pisahkan cache pratinjau yang bisa dibersihkan dari aset aktif proyek. Verifikasi ukuran dan SHA-256. Hindari unduhan besar saat membuka aplikasi.
- Simpan metadata aset berupa ID, versi, jenis, pembuat, URL sumber, lisensi, bukti dan tanggal verifikasi, hak hosting, aturan cache, penggunaan komersial, kewajiban kredit, wilayah, masa berlaku, status klaim dan status publikasi. Simpan bukti internal terpisah dari katalog publik.
- Simpan referensi versi dan bukti hak penggunaan proyek secara lokal. Tawarkan **Bukti lisensi** pada hasil ekspor. Jangan mengumpulkan riwayat edit, media atau kunci pribadi untuk pencarian aset. Bila vendor membutuhkan pelaporan, jelaskan data minimum sebelum aktivasi.
- Jika item ditarik, hentikan pemakaian baru, cek hak proyek lama dan tawarkan pengganti tanpa menghapus proyek. Sediakan jalur bantuan klaim. [YouTube mensyaratkan hak eksklusif untuk referensi Content ID](https://support.google.com/youtube/answer/1311402?hl=en). Jangan menjanjikan bebas klaim atau membolehkan pendaftaran eksklusif atas loop bersama.

## Gerbang sebelum peluncuran

- [ ] Kurasi satu paket dan periksa bukti lisensi per item. Untuk karya pesanan, sepakati penanganan klaim dan hak pengguna akhir dengan pemilik hak.
- [ ] Uji alur unduh, gunakan, bersihkan cache, buka ulang proyek offline, terapkan templat dan ekspor di HP RAM 4 GB.
- [ ] Uji unggahan terbatas dengan persetujuan pemilik akun dan aset uji berizin. Hasil tanpa klaim saat pengujian tidak menjamin bebas klaim di kemudian hari.
- [ ] Minta penawaran API hanya jika kebutuhan kreator melebihi katalog awal. Bandingkan biaya per proyek, hak offline, dukungan klaim dan hak setelah pelanggan berhenti.
