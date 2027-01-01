# Ngeklip

[Buka roadmap dan checklist pengembangan](ROADMAP.md)

[Alur penyempurnaan Ngeklip dari riset kompetitor sampai beta](docs/ALUR-PENYEMPURNAAN.md)

Prototipe studio klip Android dengan Expo SDK 58, React Native, TypeScript dan Kotlin. [Spesifikasi v1.3](docs/Ngeklip_Technical_Specification_v1.3.md) memuat seluruh cakupan, urutan tahap, serta kriteria penerimaan. Tabel berikut merangkum progres.

## Navigasi utama

Saat pertama membuka Beranda setelah pembaruan, pilih **Mulai Ngeklip** untuk langsung mengedit atau **Masuk atau daftar** untuk langsung membuka formulir akun. Panduan tersedia kembali di **Pengaturan → Tentang Ngeklip → Lihat panduan awal**.

Gunakan **Proyek Baru** atau pilih pintasan **Galeri**, **Tautan**, **YouTube** atau **Klip AI**. Geser daftar proyek terbaru untuk melihat hingga tiga proyek beserta durasi dan waktu edit. Ketuk **Lanjut edit** untuk membuka kembali proyek. Jika daftar kosong, coba video demo Senja. Geser **Template pilihan** untuk melihat enam gaya bawaan dan ketuk hati untuk menyimpan favorit.

Saat proyek galeri disimpan, Ngeklip membuat satu thumbnail JPEG per video lokal. Thumbnail yang belum tersedia pada proyek lama dibuat otomatis saat koleksi dibuka, satu video lokal per giliran. Jika gambar tidak tersedia, kartu tetap bisa dibuka melalui ikon video. Tekan **Lihat semua** untuk membuka tab Proyek. Template menyediakan enam gaya teks, dua template proyek bawaan dan koleksi pribadi. Komunitas menyediakan katalog demo lokal. Pengaturan memuat profil dan preferensi perangkat.

Ketuk ulang tab aktif untuk menggulir ke atas. Tombol Kembali Android mengikuti riwayat tab. Editor terbuka di luar bilah tab dan kembali ke halaman asal setelah proyek disimpan atau ditutup.

## Proyek

Di tab **Proyek**, ketuk **+ Baru** untuk memulai proyek. Cari berdasarkan nama dan pilih **Durasi** untuk menyaring hasil menurut panjang akhir video setelah dipotong. Pilihan durasi meliputi kurang dari 30 detik, 30–60 detik termasuk kedua batas, atau lebih dari 60 detik. Pencarian dan filter berlaku untuk semua proyek, termasuk yang belum tampil. Jika tidak ada hasil, ketuk **Atur ulang pencarian dan filter**.

Ketuk **Terbaru** untuk mengubah urutan menurut waktu edit, nama A–Z atau durasi terpanjang. Tombol di samping kolom pencarian mengganti tampilan daftar dan kisi dua kolom. Pilihan tampilan tersimpan di perangkat.

Ketuk proyek untuk melanjutkan editing. Menu **⋯** menyediakan **Ubah nama**, **Duplikasi**, dan **Hapus proyek**. Nama khusus tetap terpisah dari caption. Duplikat memakai video sumber yang sama dan menyimpan perubahan secara terpisah. Setelah konfirmasi hapus, salinan video privat hanya dibersihkan jika tidak ada proyek lain yang memakainya. Video asli di galeri tetap tersimpan.

## Template Saya

Untuk memakai ulang susunan edit, tekan ikon lapisan di sebelah tombol simpan di editor. Pilih **Proyek lengkap**, beri nama, periksa teks contoh lalu simpan. Versi 3 mempertahankan susunan potongan, gerak, warna, PiP, gambar, gaya subtitle, efek dan campuran audio. Teks contoh ikut tersimpan. Teks manual lain diganti dengan contoh kecuali kamu mengizinkan penyimpanan isinya. Media asli, tautan sumber dan transkrip tetap di proyek asal.

Buka detail template untuk melihat kebutuhan media. Template satu video dapat memakai video baru, termasuk jika facecam memakai sumber yang sama. Pilih **Pilih media per slot** untuk mengisi video, PiP terpisah, gambar dan audio satu per satu. Durasi yang terlalu pendek ditandai. Tekan **Putar** untuk memeriksa susunannya tanpa suara lalu **Buat proyek**. Untuk memakai media dari proyek lama, pilih **Pakai media dari proyek**. Ngeklip mengambil video unik, PiP terpisah, gambar dan trek audio sesuai urutan di proyek pilihan. Hasilnya menjadi proyek baru. Periksa lagi crop facecam dan gerak kamera karena lintasan lama dipakai tanpa mendeteksi subjek baru. Coba **Senja Bergerak** atau **Gaming Facecam** di katalog. Sebelum kamu memilih media, pratinjau menggunakan video Senja dan logo contoh.

Saat menggeser, mencubit atau memutar lapisan di kanvas, indikator menampilkan sudut dan skala. Garis tengah muncul bila pusat lapisan berada dalam 5 poin dari sumbu tengah. Rotasi mendekat ke kelipatan 45° dalam toleransi 2°. Panduan hilang setelah gestur selesai atau dibatalkan.

Buka **Profil** atau tab **Template → Template Saya → Buat template**. Isi nama dan teks contoh, atur posisi, ukuran dan warna, lalu simpan. Dari editor, pilih **Teks → Gaya → Simpan sebagai template**. Pilih **Gaya teks** untuk satu gaya atau **Kombinasi edit** untuk susunan multilapis.

Kombinasi menyimpan contoh teks terpilih, pengaturan bingkai, warna, animasi, transisi, efek video, efek suara sumber dan gaya subtitle. Teks manual lain memakai contoh pengganti kecuali kamu memilih menyertakan isinya. Media, tautan sumber dan transkrip tidak ikut disimpan. Waktu teks dan efek menyesuaikan durasi video tujuan. Efek yang disertakan menggantikan trek efek tujuan. Gaya klip tambahan, PiP dan gambar diterapkan ke lapisan yang tersedia menurut urutan. Gunakan urungkan untuk membatalkan penerapan sekaligus.

Ketuk kartu untuk melihat pratinjau atau menerapkan gaya ke proyek yang sudah ada. **Gunakan** langsung membuka pemilih sumber video baru. **Ubah** membuka formulir penyuntingan template pribadi. Teks proyek yang sudah terisi dipertahankan. Mengedit atau menghapus template pribadi tidak mengubah proyek sebelumnya. Koleksi pribadi hanya tersedia di perangkat ini.

## Template

**Katalog** memuat gaya bawaan dan unduhan komunitas. **Favorit** menggabungkan gaya bawaan, komunitas dan template pribadi yang ditandai. **Unduhan** hanya memuat pilihan dari komunitas. Pencarian dan posisi gulir dipertahankan saat kembali dari detail.

Cari berdasarkan judul, contoh tulisan atau posisi teks. Ketuk hati untuk menandai favorit di perangkat. Ketuk kartu di Beranda atau Template untuk melihat pratinjau 9:16 dengan latar yang sama seperti pada kartu.

- **Gunakan di video baru** membuka pilihan sumber video dan demo Senja.
- **Terapkan ke proyek** mempertahankan caption yang sudah ada, rentang klip dan bingkai. Jika caption kosong, teks contoh bisa diganti di editor. Tekan **Simpan proyek** untuk memperbarui proyek yang dipilih.
- **Coba dengan video Senja** membuka video demo di editor. Motif pada kartu hanya ilustrasi. Template mengatur posisi, warna dan ukuran teks.

## Komunitas

Tab ini menggunakan data contoh, termasuk profil kreator dan jumlah suka. Cari judul, kategori, nama kreator atau nama pengguna seperti **@nara**. Avatar kanan atas membuka Profil saya. Kartu kreator membuka profil demo beserta koleksi dan jumlah suka contoh. Pilih **Populer**, **Terbaru** atau **Disukai**. Ketuk nama kreator untuk membuka profil, atau ketuk kartu untuk melihat detail dan memakai gaya di editor.

**Unduh** memasukkan referensi gaya bawaan ke **Template → Unduhan** tanpa mengambil berkas dari internet. **Suka** di Komunitas terpisah dari **Favorit** di Template. Laporan demo tersimpan hanya pada perangkat dan belum dikirim ke moderator.

## Profil saya

Ketuk avatar di Beranda atau Komunitas, atau kartu profil di Pengaturan. Nama dan bio hanya berlaku di perangkat ini. Avatar memakai inisial nama. Di bawah ringkasan proyek, favorit dan unduhan, ada pintasan Template Saya dan Komunitas. Buka **Akun dan paket** untuk mengelola akun, mentransfer kunci API atau melihat informasi Nova. Durasi klip, waktu edit terakhir dan jumlah suka demo ada di Aktivitas di perangkat.

Level kreator dihitung dari jumlah proyek tersimpan. Pemula mulai dari 0, Perintis 3, Kreator 10, Editor 25, dan Maestro 50. Duplikat ikut dihitung. Menghapus proyek dapat menurunkan level. Level kreator tidak mengubah paket akun. Langganan Nova belum tersedia.

### Akun dan pemulihan kunci otomatis

Panduan awal dan tombol **Masuk untuk transfer kunci** juga membuka formulir akun secara langsung. Pilih **Lanjut tanpa akun** untuk kembali ke layar asal. Nama dan bio profil perangkat tetap bisa diedit tanpa akun.

Pilih **Profil → Masuk atau daftar → Daftar**. Isi email dan kata sandi minimal delapan karakter, ketuk **Buat akun**, lalu ikuti tautan konfirmasi email dan masuk di kedua HP pribadi. Jika halaman tujuan setelah konfirmasi tidak terbuka, kembali ke aplikasi dan coba masuk.

1. Di HP asal, buka **Profil → Kelola akun**. Untuk sesi lama, masukkan kata sandi akun sekali dan ketuk **Verifikasi kata sandi**. Setelah pembaruan, gunakan **Simpan semua kunci lama** dan konfirmasi. Kunci lokal hanya disalin atas permintaan. Penyedia yang sudah punya kunci di akun dilewati.
2. Setelah masuk dan penyimpanan kunci terbuka, **Pengaturan → Penyedia AI** otomatis menyimpan kunci baru dan penggantinya ke akun. Label **Akun** dan **Lokal** menunjukkan salinan yang digunakan. Tanpa login, penyimpanan tetap lokal.
3. Di HP baru, cukup masuk dengan email dan kata sandi yang sama. Kunci akun dipulihkan otomatis saat online, termasuk penyedia kustom dengan nama berdasarkan host. Tidak ada uji koneksi otomatis. **Muat ulang kunci** mengambil perubahan dari HP lain tanpa login ulang.
4. **Hapus dari akun** menghapus salinan di server. HP lain menerapkan penghapusan pada pemuatan ulang atau login berikutnya. Saat keluar, kunci akun tidak lagi tersedia. Jika ada kunci lokal sebelumnya, kunci itu kembali digunakan. Cabut kunci di dasbor penyedia untuk menghentikan akses di semua HP.

Android mengenkripsi setiap kunci dan ID penyedia dengan AES-256-GCM sebelum dikirim. Kunci pembuka diturunkan dari kata sandi dan ID akun melalui PBKDF2-HMAC-SHA256 dengan 600.000 iterasi. Android Keystore melindungi salinan kunci pembuka untuk sesi aktif. Supabase Auth menerima kata sandi saat autentikasi. Tabel akun menyimpan paket terenkripsi, penanda penyedia tersamar dan versi per akun. Gunakan kata sandi unik yang kuat. **Reset kata sandi tanpa kata sandi lama bisa membuat kunci yang tersimpan tidak dapat dibuka.** Simpan akses ke dasbor penyedia untuk membuat penggantinya.

#### Transfer manual ke penyimpanan lokal

1. Di HP asal, buka **Profil → Transfer API key**, buka penyedia dengan kunci tersimpan dan ketuk **Kirim ke HP lain**. Biarkan dialog kode terbuka. Untuk tes pertama gunakan kunci dummy minimal 8 karakter tanpa spasi.
2. Di HP tujuan, buka **Pengaturan → Transfer API key** dan pilih penyedia yang sama tanpa kunci tersimpan. Untuk penyedia kustom, masukkan Base URL yang sama. Ketuk **Terima dari HP lain** lalu masukkan kode 32 karakter. Jangan bagikan kode ini. Tidak ada uji koneksi otomatis.
3. Untuk membatalkan transfer aktif, buka **Profil → Kelola akun → Batalkan transfer**. Transfer baru menggantikan yang lama. Keluar akun, mengganti kunci atau menghapusnya di satu HP tidak mencabut salinan di HP lain. Hapus kunci lokal secara terpisah sebelum berganti pengguna.

Android membuat kode acak 128 bit per transfer dan mengenkripsi kunci dengan AES-GCM yang terikat ke akun dan penyedia. Supabase menyimpan paket terenkripsi hingga dihapus setelah penerimaan atau dibatalkan. RLS membatasi pembacaan ke pemilik selama 10 menit. Tugas terjadwal membersihkan paket kedaluwarsa setiap menit. Kode tetap di dialog Android dan sesi akun disimpan melalui SecureStore. Profil, media, proyek dan pengaturan model tetap lokal.

Untuk build sendiri, salin `.env.example` ke `.env.local`, isi URL proyek HTTPS dan publishable key Supabase. Jangan masukkan kredensial admin ke variabel publik. Terapkan migrasi di `supabase/migrations` pada proyek yang dituju dan jalankan uji transaksi di `supabase/tests/key_transfers.sql` dan `supabase/tests/account_keys.sql`. Tanpa konfigurasi, editor tetap bisa dipakai secara lokal.

## Pengaturan

- Ubah nama profil lokal dan tema tanpa akun. Pembelian belum aktif.

### Penyedia AI di Android

Tag **Direkomendasikan** menandai Groq dan OpenCode untuk transkripsi bertiming dan OpenRouter untuk analisis momen. Ketuk nama penyedia untuk membaca alasannya. Tag ini tidak memilih penyedia secara otomatis.

Di **Pengaturan → Penyedia AI**, pilih OpenRouter, OpenCode, NVIDIA NIM, Groq, Google Gemini atau OpenAI. Pilih **Tambah kunci** untuk memasukkan kunci pribadi di dialog Android. Gunakan kunci khusus dengan izin dan batas pengeluaran seperlunya. Gunakan kunci dummy pada build pengembangan.

- **Tersimpan · Lokal** berarti Android dapat membuka salinan lokal yang dienkripsi dengan AES-256-GCM. Kunci enkripsi per penyedia disimpan di Android Keystore. Berkas terenkripsi berada di direktori privat yang dikecualikan dari pencadangan Android.
- **Uji koneksi** mengirim kunci melalui HTTPS langsung ke penyedia untuk membaca informasi kunci OpenRouter atau daftar model penyedia lain. Pengalihan diblokir. Tidak ada audio, video atau transkrip yang dikirim. **Terverifikasi** hanya berlaku untuk pemeriksaan tersebut selama panel terbuka. Hak akses model dan kuota dapat berbeda.
- Saat tidak masuk, **Ganti kunci** mengganti salinan lokal. **Hapus kunci lokal** menghapus salinan dan kunci enkripsi di perangkat. Cabut kunci di dasbor penyedia jika sudah tidak digunakan atau jika perangkat hilang.

Kunci asli perlu tersedia sementara di memori Android saat digunakan. Perangkat yang telah disusupi, papan klip dan keyboard pihak ketiga tetap dapat menimbulkan risiko. Editor lokal tidak memerlukan kunci.

#### Model per tugas

1. Buka **Pengaturan → Model AI**. Pilih **Transkripsi** atau **Analisis momen**. Tiap tugas memiliki pilihan sendiri.
2. Hubungkan API terlebih dahulu. Pemilih membaca [model akun OpenRouter](https://openrouter.ai/docs/api/api-reference/models/list-models-filtered-by-user-provider-preferences-privacy-settings-and-guardrails) atau [workspace OpenCode](https://opencode.ai/docs/console/api/models) langsung dari perangkat. OpenCode memerlukan akses Models → Read. Koneksi tambahan dan Go muncul jika workspace menyediakannya. Kegagalan autentikasi tidak memuat katalog publik. Untuk penyedia kustom langsung, periksa URL dan konfirmasi sebelum memuat.
3. Cari nama, koneksi atau ID di semua tarif. **Router & Fusion** menampilkan router yang tersedia di akun OpenRouter. [Fusion](https://openrouter.ai/docs/guides/routing/routers/fusion-router) dapat menagih beberapa panggilan per analisis. **Sesuai** menyaring model berdasarkan metadata kemampuan dan ID yang dikenali. Transkripsi perlu dukungan penanda waktu. **Semua** juga menampilkan model yang belum bisa dipilih beserta alasannya. Beberapa layanan kompatibel OpenAI hanya mencantumkan ID, sehingga kemampuan model harus diperiksa lagi saat pemrosesan tersedia.
4. Buka **Simulasi biaya** untuk mengubah durasi audio atau jumlah token masuk dan keluar. Perkiraan USD berlaku untuk satu permintaan. Tarif berasal dari katalog atau daftar tarif model tertentu. Kuota, biaya tambahan, perubahan tarif dan jumlah potongan audio dapat memengaruhi tagihan. Tarif yang tidak tersedia ditandai terpisah.
5. Ketuk model lalu **Simpan pilihan**. Pilihan lokal mencatat ID penyedia dan model, jalur koneksi, protokol jika diperlukan serta apakah tarif nol wajib dipertahankan. Gunakan **Muat ulang** untuk memeriksa ketersediaan terbaru. Jika model menghilang, pilih penggantinya sendiri. **Hapus pilihan** tidak menghapus kunci. Penghapusan kunci atau penyedia menghapus pilihan terkait.

Rekomendasi transkripsi Groq mengutamakan Whisper Large V3 Turbo untuk waktu per kata dan segmen dengan tarif rendah. Untuk analisis momen, rekomendasi OpenRouter mengutamakan model teks dengan keluaran terstruktur dan tarif dasar gratis. Label ini belum mengukur kualitas hasil pada video pengguna. Pemilihan model belum memulai transkripsi atau analisis.

#### Model gratis dan kuota

OpenRouter dan OpenCode selalu membuka tab **Gratis** terlebih dahulu. Hanya model yang sesuai tugas dan bertarif nol yang muncul. Jika tidak ada yang cocok, aplikasi tetap pada tab ini. Pilih **Berbayar** jika ingin menggunakan kredit atau **Tarif lain** untuk memeriksa model tanpa informasi harga yang memadai. Aplikasi meminta konfirmasi sebelum menyimpan pilihan berbayar atau bertarif belum pasti. Saldo akun tidak dibaca. Pilihan baru bertarif nol diperiksa sebelum pemrosesan. Jika tarif berubah atau hilang, pilih ulang model. Simpan ulang pilihan lama untuk mengaktifkan pemeriksaan ini. Pilihan tersimpan tetap sama sampai kamu menggantinya.

- Untuk analisis momen, cek [Nemotron 3.5 Super VL di OpenRouter](https://openrouter.ai/nvidia/nemotron-3.5-super-vl%3Afree) atau `deepseek-v4.1-flash-free` dan `hy4-flash-free` di [OpenCode](https://opencode.ai/docs/console/models/). Model gratis OpenCode dapat berubah.
- [NVIDIA NIM](https://docs.api.nvidia.com/nim/reference/llm-apis) memakai endpoint chat langsung. Katalog yang hanya mengembalikan ID tidak membuktikan tarif nol. Penyedia kustom bisa menampilkan tarif nol jika katalog mencantumkan biaya prompt dan completion nol tanpa biaya permintaan.
- Untuk waktu per kata, cek [Whisper Large V3 Turbo](https://console.groq.com/docs/speech-to-text) dan [kuota paket gratis Groq](https://console.groq.com/docs/rate-limits). Tarif standar tetap ditampilkan karena aplikasi tidak membaca sisa kuota akun.

#### Cadangan model analisis momen

Di panel YouTube, tombol **Cek caption tanpa AI** memeriksa caption dan metadata publik tanpa mengirim konten ke model. Mode Otomatis mencoba trek asli, lalu Indonesia dan Inggris jika trek sebelumnya kosong. Jika YouTube membatasi akses, pemeriksaan berhenti. Caption yang berhasil diperiksa dipakai lagi selama panel terbuka untuk video dan bahasa yang sama.

Jika persiapan Python atau FFmpeg gagal, Ngeklip mencoba memulihkan pustaka dari paket aplikasi sekali secara lokal. Jika muncul kode YT01–YT07, laporkan kode, versi Android dan nama perangkat. Tidak perlu menghapus data aplikasi atau membagikan kunci API.

Di panel YouTube, pilih **Pilih Auto Free atau model gratis** lalu **Auto Free**. Periksa nama penyedia sebelum menyetujui. Pilihan ini berlaku selama sesi berlangsung dan hanya memakai katalog langsung OpenRouter dan OpenCode yang tercantum di panel. Ngeklip mengecek ulang tarif teks sebelum analisis dan mengabaikan rute workspace, model NVIDIA, model perute otomatis dan tarif yang tidak terverifikasi. Transkripsi audio opsional memiliki izin dan tarif tersendiri.

Mode Per bagian mempertahankan model yang berhasil. Auto Free mencoba maksimal tiga model secara berurutan per bagian dan menjeda penyedia yang melaporkan batas akun. Jika keluaran terpotong, aplikasi dapat membagi lagi bagian panjang yang gagal. Model OpenRouter yang mendukung keluaran terstruktur menerima skema JSON. Jika beberapa baris rusak, aplikasi mempertahankan baris yang lolos pemeriksaan. Indeks baris dipetakan kembali ke waktu caption di HP.

Jika analisis terhenti sesudah transkrip tersedia, pilih **Lihat kandidat lokal tanpa mengirim ulang**. Kandidat berlabel Lokal memakai isi caption dan data putar ulang. Skor lokal mengikuti persentase putar ulang dan bernilai nol jika data itu tidak tersedia.

**Sekali kirim** tersedia sebagai opsi manual. Ngeklip mengirim seluruh teks dari rentang pilihan beserta waktu dan sinyal putar ulang dalam satu permintaan analisis tanpa cadangan otomatis. Jumlah Auto meminta hingga 10 momen. Batas aplikasi 240.000 karakter termasuk instruksi. Batas konteks model bisa lebih kecil. Jika teks terlalu panjang, pilih **Per bagian** atau ubah rentang. Pengambilan caption dan transkripsi audio opsional tetap terpisah dari analisis.

**Per bagian** adalah pilihan awal. Ngeklip mengirim semua caption secara berurutan, mempertahankan model yang berhasil, lalu menggabungkan dan mengurutkan rekomendasi. Cadangan awal dibatasi pada model gratis sekeluarga untuk pilihan gratis yang didukung. **Sorotan** memeriksa seluruh rentang di HP, menyusun maksimal 24 kandidat yang tidak tumpang tindih berdasarkan topik, isi percakapan, target durasi, persebaran waktu dan minat putar ulang, lalu mengirim cuplikan teks kandidat dalam kelompok berisi maksimal delapan klip. AI diminta memilih hingga dua klip per kelompok dengan judul, alasan dan skor. Skor merupakan penilaian model, bukan prediksi jumlah penonton.

Selama panel terbuka, **Lanjutkan** menggunakan transkrip dan bagian yang sudah berhasil. Pilih model gratis lain dalam sesi untuk mencoba bagian yang gagal tanpa mengubah pengaturan utama. Progres ini hanya berada di memori. Mengubah rentang atau bahasa mengambil ulang sumber. Perubahan topik, metode, target atau jumlah mengulang analisis teks. Hasil dapat dicari dan diurutkan menurut skor, waktu, durasi dan pilihan tanpa mengubah indeks impor.

Di YouTube, pilih durasi 15, 30, 60 detik atau Auto untuk mengikuti isi percakapan. Dalam mode Per bagian, jumlah Auto meminta hingga tiga momen per bagian dan menyaring hasil yang tumpang tindih hingga maksimal 50 rekomendasi. Gunakan kolom pencarian opsional untuk mengutamakan topik tertentu. Mengubah topik mengulang analisis teks.

Dalam mode Per bagian, Ngeklip membagi masukan di batas frasa dengan anggaran sekitar 7.500 karakter per permintaan. Untuk caption YouTube di atas 20 menit, aplikasi menggabungkan frasa berdekatan tanpa membuang teks dan memproses sekitar 17.500 karakter per bagian. Satu frasa panjang tetap utuh. Bagian yang lebih kecil bisa menambah jumlah permintaan. Aplikasi mengambil waktu dari caption dan menyaring indeks yang keliru sebelum menilai keberhasilan model. Jika semua usulan dalam respons nonkosong gagal divalidasi, cadangan dapat mencoba bagian tersebut.

Untuk model gratis OpenRouter dan OpenCode, pilih **Sekeluarga** (bawaan), **Lintas keluarga** atau **Mati** sebelum menyetujui analisis YouTube atau editor. Jika workspace hanya memiliki satu Intellect gratis, pilih **Lintas keluarga** agar model gratis lain bisa membantu. Aplikasi memeriksa katalog, koneksi, protokol, kemampuan teks dan tarif. OpenRouter boleh mencoba penyedia lain untuk model yang sama dengan batas harga input, output dan permintaan nol saat cadangan aktif.

Dalam **Lintas keluarga**, pilih **Cek** pada penyedia lain yang sudah terhubung. Aplikasi memakai kunci layanan itu untuk memeriksa katalog. Tinjau model dan alamat tujuan, lalu pilih **Gunakan** sebelum menyetujui analisis. Hanya model teks dengan tarif nol terkonfirmasi dan koneksi langsung yang ditawarkan. Koneksi yang hanya menyebut kuota uji bisa tidak memiliki model yang memenuhi syarat. Tanpa pilihan tambahan, analisis tetap memakai penyedia utama.

Jika kapasitas model penuh, layanan sementara tidak tersedia atau respons awal tidak terbaca, aplikasi mencoba maksimal dua model cadangan untuk bagian yang gagal dan melanjutkan dengan model yang berhasil. Setelah berhasil, model dipertahankan selama masih tersedia dan diizinkan. Format yang keliru pada bagian berikutnya menghentikan sesi untuk dilanjutkan dengan model yang sama. Penyedia tambahan yang dipilih mendapat prioritas setelah pemeriksaan ulang model dan harga. Cadangan berikutnya memakai penyedia utama. Batas akun, saldo dan 429 tanpa penyebab yang jelas menghentikan proses. Setiap momen menampilkan penyedia dan model yang menghasilkannya. Persetujuan cadangan hanya mencakup analisis teks, waktu dan data putar ulang yang tersedia.

**Uji model** mengirim teks contoh setelah konfirmasi dan memakai kuota akun. Status sibuk dan keberhasilan terbaru hanya disimpan di memori sesi. Label BYOK muncul ketika OpenRouter mengonfirmasi penggunaan kunci sendiri pada respons tersebut. Tarif atau kuota di penyedia kunci tetap berlaku.

#### Transkripsi dengan chat audio

Model yang menerima audio dan menghasilkan teks dapat digunakan dari editor dan alur YouTube. Pilih **Transkripsi → Sesuai** untuk melihat semua tarif di workspace. [OpenRouter](https://openrouter.ai/docs/guides/overview/multimodal/audio) menggunakan Responses. [NVIDIA NIM](https://docs.nvidia.com/nim/large-language-models/advanced-use-cases/multimodal-input) menggunakan Chat Completions dengan WAV yang disertakan langsung. Koneksi OpenCode mengikuti protokol dari katalog. Periksa izin penggunaan rekaman di endpoint yang dipilih. [Endpoint gratis Nemotron Omni](https://openrouter.ai/nvidia/nemotron-3-nano-omni-30b-a3b-reasoning:free) melarang data pribadi termasuk suara orang.

Chat audio diminta mengembalikan waktu per frasa. Aplikasi memeriksa urutan, batas waktu dan tumpang tindih. Periksa sinkronisasi saat pratinjau. Jika respons gagal, aplikasi tidak memilih model lain. Untuk permintaan chat audio OpenRouter yang disimpan gratis, aplikasi menonaktifkan penyedia cadangan dan membatasi harga input, output dan permintaan ke nol. Kuota, tarif audio dan kebijakan di balik koneksi workspace tetap ditentukan oleh penyedia.

#### Penyedia kustom

1. Pilih **Tambah penyedia kustom** untuk layanan yang mendukung API kompatibel OpenAI melalui HTTPS dengan autentikasi Bearer.
2. Isi nama unik dan Base URL dari dokumentasi penyedia, misalnya `https://api.example.com/v1`. Nama dan alamat disimpan lokal tanpa enkripsi. Jangan cantumkan rahasia, parameter URL atau akhiran `/models`.
3. Pilih **Simpan penyedia**, lalu **Tambah kunci**. Periksa alamat yang ditampilkan Android dan gunakan kunci khusus layanan tersebut.
4. **Uji koneksi** meminta konfirmasi sebelum mengirim kunci ke `GET <Base URL>/models`. Daftar model yang terbuka untuk umum dapat merespons tanpa memvalidasi kunci. Periksa kebijakan privasi layanan sebelum menggunakannya.

Setiap Base URL memiliki kunci terpisah, termasuk jika alamatnya sama dengan layanan bawaan. Untuk mengganti alamat, hapus penyedia dan daftarkan lagi. **Hapus kunci** mempertahankan konfigurasi. **Hapus penyedia** menghapus konfigurasi beserta kunci lokalnya.

Untuk mencoba [OpenCode Console](https://opencode.ai/docs/console/api/inference), pilih **OpenCode** dan masukkan kunci khusus Console. Periksa tarif transkripsi secara terpisah. Analisis teks gratis tetap dapat didahului transkripsi berbayar. Pilih Whisper untuk penanda waktu. Model lain dapat mengembalikan teks tanpa waktu sehingga tidak dapat dipakai untuk membuat klip.
- Pilih buffer pemutar Hemat (8 MiB), Seimbang (16 MiB) atau Lancar (32 MiB). Perubahan berlaku saat editor dibuka kembali.
- Simpan preferensi resolusi, batas FPS dan bitrate untuk ekspor Android.
- Buka Penyimpanan untuk melihat jumlah proyek, ukuran salinan impor, cache pemutar dan ruang kosong. Mengosongkan unduhan demo tidak menghapus proyek, suka atau favorit.

### Tema

Di **Pengaturan**, setiap menu membuka halaman tersendiri. Pilih **Notifikasi** untuk mengatur preferensi promo di HP ini. Promo nonaktif secara bawaan dan pengiriman promosi belum tersedia. Sakelar ini tidak mengubah notifikasi ekspor.

Buka **Pengaturan → Tampilan**. Pilih **Ikuti sistem** (bawaan), **Terang**, atau **Gelap**. Pilihan tersimpan di perangkat dan berlaku di semua tab serta editor. Warna teks pada video tetap mengikuti setelan proyek.

Jika build Android lama selalu terang, jalankan `npx expo prebuild --platform android --no-clean --no-install` lalu build ulang APK. Pastikan resource `expo_system_ui_user_interface_style` bernilai `automatic`.

## Mencoba UI

Pakai Node.js 24 dan Expo Go yang mendukung SDK 58. Jalankan `npm ci` lalu `npm start`. Sambungkan HP dan komputer ke Wi-Fi yang sama dan pindai QR di terminal.

1. Tekan **Proyek Baru → Galeri** untuk mengimpor salinan video ke ruang privat aplikasi. Untuk mencoba tanpa memilih video, tekan **Proyek Baru → Coba editor dengan Senja** untuk membuka video Senja sepanjang 10 detik. Demo disertakan dalam proyek.
2. Ketik teks dan pilih posisi, ukuran serta warna. Di **Bingkai**, coba **Isi layar** dan **Pas di layar**.
3. Di **Potong**, geser pegangan merah muda untuk mengatur awal dan akhir klip. Ketuk atau geser bagian tengah garis waktu untuk mencari adegan. Video galeri dan demo menampilkan hingga delapan thumbnail. Tautan MP4 memakai skala waktu agar tidak ada permintaan jaringan tambahan untuk thumbnail. Gunakan tombol 0,1 detik untuk penyesuaian. Pemutaran pratinjau belum presisi per frame.
4. Gunakan **Belah klip** untuk memisahkan bagian video pada posisi putar. Di **Teks**, tambahkan dan pilih lapisan, geser batas waktu tampil, lalu geser, cubit atau putar teks langsung di kanvas. Simpan sebagai template mengambil gaya lapisan terpilih.
5. Editor menyimpan perubahan ke proyek yang sama setelah 1,2 detik tanpa edit. **Urungkan** dan **Ulangi** menyimpan hingga 40 langkah selama editor terbuka. **Buang perubahan** hanya membatalkan edit yang belum tersimpan. Simpan proyek dan buka kembali dari beranda. Proyek hanya tersedia di aplikasi yang menyimpannya. Expo Go dan APK pengembangan memiliki penyimpanan terpisah.

## Timeline hasil akhir dan gambar

Strip thumbnail menunjukkan waktu sumber video utama. Penggaris **Hasil** di bawahnya mengikuti durasi setelah pemotongan dan penambahan klip. Geser penggaris untuk melihat hasil. Ketuk jalur untuk membuka pengaturannya. Geser klip tambahan untuk mengubah urutan, atau geser PiP, teks, gambar dan musik untuk menggeser waktu tampil. Satu geseran dapat dibatalkan dengan satu ketukan Urungkan.

Di **Gambar**, tambahkan hingga enam foto atau logo. Atur waktu, lebar, posisi, rotasi dan urutan. Salinan PNG privat mempertahankan transparansi dan sisi terpanjangnya dibatasi 1280 piksel untuk menghemat memori. Gambar tampil di atas video dan PiP, di bawah teks. Ekspor gambar memerlukan build Android tahap 13 atau lebih baru.

Cubit penggaris **Hasil** atau gunakan tombol − dan + untuk mengatur zoom 1× hingga 16×. Ketuk angka zoom untuk kembali ke 1×. Tombol panah menggeser tampilan. Magnet membantu menyelaraskan tepi dengan penanda putar atau batas lapisan lain. Matikan magnet untuk penyesuaian bebas.

Geser pegangan di tepi blok untuk memangkas video, PiP, gambar, teks atau musik. Klip video berikutnya merapat secara otomatis. Untuk mengembalikan rentang audio asli, pilih **Audio → Pulihkan potongan audio**.

Teks baru dimulai di posisi putar dan dapat melewati sambungan video. Pilih **Teks → Sepanjang hasil** untuk menampilkan lapisan dari awal sampai akhir durasi saat ini. Teks lama tetap mengikuti sumber utama sampai waktunya diedit. Ekspor teks lintas klip dan musik yang dipangkas membutuhkan build Android tahap 14 atau lebih baru.

## Klip tambahan, PiP dan audio

Di **Bingkai**, susun hingga 12 klip setelah video utama dan tambahkan hingga dua video kecil (PiP) tanpa suara. Atur potongan, posisi, ukuran, rotasi dan opasitas.

- Pilih video utama atau klip tambahan, lalu pilih **Kecepatan klip** dari 0,5× hingga 2×. **Kurva** mengatur kecepatan awal, tengah dan akhir dengan maksimal 16 langkah. Semua potongan video utama memakai satu kurva. Teks yang mengikuti sumber ikut berubah waktunya. Teks di timeline hasil, musik tambahan dan PiP tetap memakai waktu hasil.
- Tekan **Tambah keyframe akhir**, lalu tentukan **Posisi titik baru** dan tekan **Tambah**. Pilih titik untuk mengatur posisi, skala, rotasi dan opasitas. Editor menghitung gerak secara linear di antara titik. Posisi titik memakai persentase durasi klip agar tetap mengikuti perubahan kecepatan.
- Di **Bingkai**, pilih **Salin ke PiP** atau pilih PiP yang sudah ada. Di **Masker PiP**, pilih lingkaran, persegi atau oval lalu atur ukuran 20–100%. Gunakan posisi, skala dan rotasi untuk menggerakkan lapisan beserta maskernya.
- Pilih **Blend mode** untuk menggabungkan PiP dengan video di bawahnya. **Multiply** menggelapkan, **Screen** menerangkan, **Overlay** menonjolkan kontras dan **Difference** menampilkan selisih warna. **Normal** memakai opasitas biasa. Pratinjau blend mode memerlukan Android 10 atau lebih baru. Ekspor memakai APK terbaru.
- Di **Bingkai → PiP → Hapus latar PiP**, pilih **Chroma key** untuk menghapus hijau, biru, magenta atau warna HEX enam digit. Pilih warna sesuai hasil koreksi warna. Atur **Toleransi warna** untuk jangkauan warna yang hilang dan **Kelembutan tepi** untuk transisi transparansi.
- Pilih **Orang** untuk memisahkan subjek manusia dari latar menggunakan model ML Kit yang disertakan dalam APK Android. Pemrosesan berlangsung di perangkat. Pratinjau memakai masker terbaru yang tersedia, sedangkan ekspor menghitung masker setiap frame aktif. Detail halus seperti rambut atau gerakan cepat bisa menghasilkan tepi yang kurang rapi. Pilih **Nonaktif** untuk mengembalikan latar PiP.
- Di **Bingkai → Gerakan kamera**, pilih **Lacak titik** lalu ketuk detail yang kontras pada gambar awal untuk menjaga posisinya. Pilih **Stabilkan** untuk meredam guncangan horizontal dan vertikal. Rotasi belum dikoreksi. Setiap video utama atau klip tambahan dapat memakai satu efek gerakan. Atur kekuatan ke 50%, 75% atau 100%, atau pilih **Hapus efek**.
- Analisis berjalan di Android pada video lokal atau demo. Rentang sumber dari awal potongan pertama hingga akhir potongan terakhir harus 0,2–30 detik, termasuk jeda antarpotongan. Ulangi analisis jika memperluas rentang atau mengubah cara video mengisi bingkai. Tepi dipangkas otomatis agar gerakan kamera tidak memperlihatkan area kosong.
- Di **Warna**, pilih video utama, klip tambahan atau PiP. Pilih **Hangat**, **Sejuk**, **Pudar**, **Tegas** atau **Mono** dan atur intensitas 0–100%. **Asli** menonaktifkan preset sambil mempertahankan koreksi manual. **Atur ulang warna** menghapus keduanya pada video terpilih.
- Koreksi kecerahan, kontras, saturasi, eksposur, suhu, tint, sorotan dan bayangan berlaku sebelum teks dan gambar ditambahkan. Android 13 ke atas menyesuaikan sorotan dan bayangan berdasarkan luminans. Android 12 dan sebelumnya menggunakan pendekatan linear pada pratinjau dan ekspor.
- Perbarui APK Android untuk mengekspor proyek dengan pengaturan baru.

### Audio multitrack dan narasi

- Di **Audio**, pilih **Impor musik** atau **Ekstrak dari video** untuk menambah hingga enam trek lokal di luar suara video. Ketuk trek di timeline atau panel audio untuk mengatur waktu mulai, potongan, volume, bisu dan fade. Proyek lama dengan satu trek tetap dapat dibuka.
- Posisikan kursor, pilih **Rekam narasi**, lalu izinkan mikrofon. Video dijeda selama perekaman. Pilih **Selesai** untuk menambahkan rekaman di posisi tadi. **Batal** atau berpindah aplikasi selama perekaman membuang rekaman tersebut.
- Untuk rekaman yang diimpor, pilih jenis **Narasi**. Pilih **Aktifkan ducking** agar musik dan suara video turun ke 30% dari volume masing-masing selama rentang narasi, termasuk jeda hening. Penurunan dimulai 150 ms sebelum narasi dan volume pulih dalam 300 ms setelahnya. Narasi bisu atau bervolume nol diabaikan.
- Gunakan APK Android tahap 19 atau lebih baru untuk merekam dan mengekspor campuran beberapa trek. Ekstraksi WAV dan tampilan gelombang suara memerlukan build Android Ngeklip.

### Beat Sync

- Impor musik atau ekstrak audio dari video di **Audio**. APK Android mendeteksi kenaikan energi suara secara lokal saat membaca trek tambahan. Pada proyek lama pilih **Deteksi ketukan**. Penanda bisa melewatkan ketukan lembut atau mengikuti bunyi lain yang menonjol.
- Penanda di penggaris **Hasil** mengikuti posisi dan potongan trek. Aktifkan magnet untuk menempelkan tepi klip ke penanda terdekat. Sembunyikan ketukan untuk mengabaikannya tanpa menghapus analisis. Maksimal 20.000 penanda disimpan per trek.
- Pilih **1 ketuk**, **2 ketuk** atau **4 ketuk**, lalu **Bagi video utama** untuk membuat batas potongan dari ketukan pertama yang terlihat, hingga 64 bagian. Durasi hasil tetap sama.
- Untuk multiklip, **Selaraskan sambungan** memangkas ujung klip sampai 0,5 detik agar klip berikutnya mulai pada ketukan sebelumnya. Klip terakhir tetap utuh. Gunakan **Urungkan** untuk membatalkan seluruh penyesuaian.

## Transkripsi otomatis di Android

Di editor, buka **Teks → Transkrip**. Keempat mode bisa memakai audio asli klip.

- **Groq** menyediakan Whisper Large V3 untuk akurasi dan V3 Turbo untuk kecepatan. Simpan kunci Groq di Pengaturan → Penyedia AI. Tekan **Periksa model**, tinjau kuota dan tarif akun, lalu setujui pengiriman audio jika sesuai. Pilihan ini hanya memakai model Groq yang dipilih dan tidak mengubah preferensi Manual.

- **Lokal** menyarankan model Whisper berdasarkan RAM perangkat dan memori yang tersedia saat panel dibuka. Pilihan awal biasanya Tiny (32 MB) pada HP 4 GB, Small (190 MB) pada HP 6 GB dan Large V3 Q5 (1,08 GB) jika memori mencukupi. Ukuran ini menunjukkan unduhan, bukan penggunaan RAM. Kamu bisa memilih sendiri. Tiny paling ringan, tetapi beberapa kata bisa kurang tepat. Pratinjau video berhenti sementara selama pemrosesan lokal. Pilih Indonesia atau deteksi bahasa, lalu ketuk **Transkripsi di HP**. Biarkan editor terbuka saat mengunduh model dan memproses audio. Setelah unduhan terverifikasi, transkripsi bisa berjalan tanpa internet. Jika proyek sudah punya transkrip, periksa pratinjau hingga 30 segmen lalu pilih **Ganti transkrip** atau **Buang hasil** sebelum menutup panel.
- **Auto Free** mencari hingga tiga model audio bertarif nol di OpenRouter dan OpenCode langsung. Periksa daftar tujuan dan ketentuan model sebelum menyetujui pengiriman. Model yang berhasil dipakai lagi hingga gagal. Saat melanjutkan di panel yang sama dengan timeline yang sama, bagian yang berhasil dapat digunakan kembali selama sesi masih aktif.
- **Manual** memakai model pilihanmu. Ikuti langkah berikut untuk menyiapkannya.

1. Di **Pengaturan → Penyedia AI**, simpan kunci pribadi. Pilih model transkripsi bertiming di **Model AI**. Pemilih mengurutkan model sesuai tugas dalam satu penyedia, dimulai dari tarif nol. Rekomendasi memakai petunjuk seperti dukungan penanda waktu dan keluaran terstruktur. Kualitas bahasa Indonesia belum diukur. **Kuota Gratis** menunjukkan opsi paket, bukan saldo tersisa. **Langganan** menandai jalur Go.
2. Buka proyek yang memakai MP4 lokal dari galeri, atur potongan dan kecepatan, lalu pilih **Teks → Transkrip → Manual → Periksa model**. Tahap ini memeriksa ketersediaan model tanpa mengirim audio. Untuk layanan kustom, periksa alamat katalog sebelum melanjutkan.
3. Periksa alamat tujuan, model, durasi sumber, jumlah bagian dan estimasi biaya jika tersedia. Suara asli video utama dan klip tambahan yang dipertahankan akan dikirim sebelum efek kecepatan dan volume, termasuk sumber yang dibisukan. Musik, rekaman narasi tambahan, PiP dan gambar tidak dikirim. OpenRouter dapat meneruskan audio ke penyedia model.
4. Aktifkan izin pada dialog dan ketuk **Kirim audio**. Tetap di editor sampai selesai. Aplikasi mengekstrak WAV mono 16 kHz di memori per bagian maksimal 60 detik untuk transkripsi khusus atau 20 detik untuk chat audio. Batal atau berpindah aplikasi menghentikan proses. Bagian yang telah dikirim mungkin tetap ditagih dan disimpan sesuai kebijakan penyedia.
5. Ketuk teks untuk melompat ke waktu hasil. Transkrip dan asal model disimpan bersama proyek setelah seluruh proses berhasil. Mengubah urutan, potongan atau kecepatan membuat waktu lama tidak berlaku. Hasil sebelumnya dapat dilihat, dihapus atau diganti dengan transkripsi baru.

Tahap ini mendukung respons bertiming API kompatibel OpenAI, OpenRouter serta anotasi kata Gemini Transcribe 1. Pengujian dengan kunci aktif dan ucapan nyata masih diperlukan. Tautan daring dan demo tanpa suara belum didukung. Penyimpanan dibatasi hingga 40.000 entri dan 550.000 karakter JSON untuk data bertiming per proyek. Potong video jika melampaui batas. Pembuatan subtitle memerlukan transkrip dengan waktu yang valid.

### Auto Caption

Di editor, buka **Teks → Subtitle → Buat subtitle dari transkrip**. Ngeklip menyusun frasa di perangkat tanpa permintaan AI tambahan. Jika penyedia hanya memberikan waktu per segmen, pembagian waktu frasa panjang mengikuti panjang teks dan bisa dikoreksi.

Gunakan **Sebelumnya**, **Lihat** dan **Berikutnya** untuk memeriksa teks. Ubah teks atau geser batas waktu dalam langkah 100 ms. Kosongkan teks untuk menyembunyikan satu subtitle. **Gaya semua subtitle** mengatur posisi, ukuran, font, warna, garis tepi, bayangan dan latar.

Subtitle tersimpan terpisah dari transkrip dan teks manual. Menghapus transkrip tetap menyisakan subtitle. Membuat ulang subtitle mengganti koreksi tetapi mempertahankan gaya. Setelah potongan atau kecepatan berubah, buat ulang dari transkrip terbaru atau hapus subtitle sebelum ekspor. Teks yang terlihat menyatu dengan video MP4.

### Analisis momen

1. Pilih model teks di **Pengaturan → Model AI → Analisis momen**. Penyedia analisis boleh berbeda dari penyedia transkripsi.
2. Di editor dengan transkrip yang masih sesuai, buka **AI → Cari momen menarik**. Atur target 15, 30 atau 60 detik dan maksimal 1, 3 atau 5 rekomendasi. Durasi aktual mengikuti batas frasa.
3. Ketuk **Periksa model analisis** untuk memeriksa katalog dan tarif. Tinjau tujuan dan estimasi penggunaan. Aktifkan persetujuan lalu ketuk **Kirim dan analisis**. Penyedia menerima transkrip asli, nomor dan waktu frasa, serta instruksi. Video, audio, alamat sumber dan perubahan subtitle tetap lokal. OpenRouter dapat meneruskan teks ke penyedia model.
4. Tinjau judul, alasan dan skor dari model. **Awal** dan **Akhir** memindahkan posisi video. **Tandai** menyimpan pilihan di proyek tanpa memotong video. Rekomendasi tersimpan bersama transkrip dan identitas model. Menghapus atau mengganti transkrip juga menghapus rekomendasi terkait.

Transkrip panjang dibagi menjadi beberapa permintaan. Setiap bagian dinilai terpisah sehingga momen yang melintasi batas bagian bisa terlewat. Ngeklip mengurutkan hasil dan menyaring rentang yang sangat bertumpuk. Estimasi biaya menggunakan tarif katalog atau tarif bawaan jika tersedia. Pembatalan dan kegagalan mempertahankan hasil lama. Permintaan yang sudah dikirim mungkin tetap ditagih. Pengujian lokal menggunakan respons simulasi.

### Buat proyek dari momen

- Dari **Beranda → Klip AI**, pilih MP4 galeri untuk langsung membuka panel AI. Memilih video tidak mengirim data ke penyedia.
- Pada proyek dengan rekomendasi, buka **AI → Momen pilihan**. Tekan **Tandai** pada momen yang diinginkan lalu **Buat klip ditandai**, atau pilih **Buat semua klip**. Periksa daftar judul dan konfirmasi.
- Buka hasil melalui tab **Proyek**. Setiap klip dapat disunting dan diekspor sendiri. Klip memakai media yang sama dan tidak memerlukan permintaan AI tambahan. Penyimpanan satu kelompok berlangsung sekaligus agar tidak ada proyek setengah jadi.
- Potongan mengikuti waktu hasil edit, termasuk jeda sumber yang dibuang, kurva kecepatan dan klip tambahan. Transkrip, subtitle, lapisan teks, gambar, PiP dan trek audio dipangkas ke rentang klip. Rekomendasi tetap di proyek asal. Jika waktu subtitle sudah tidak sesuai, buat ulang atau hapus subtitle sebelum membuat klip.

Durasi dapat bergeser beberapa milidetik karena pembulatan waktu sumber. Posisi keyframe dibulatkan ke persen terdekat. Transisi dan efek audio di tepi klip mengikuti batas baru. **Ubah kurva** mengubah kurva hasil potongan menjadi tiga titik yang dapat diatur lagi.

### YouTube VOD dan MP4 lokal

Buka **Beranda → YouTube** atau **Proyek Baru → YouTube**. Tempel tautan HTTPS satu video, lalu ketuk **Periksa tautan**. Ngeklip membaca judul, kanal dan gambar pratinjau bila tersedia melalui [oEmbed YouTube](https://oembed.com/providers.json). Hanya URL standar dengan ID video yang digunakan untuk pemeriksaan. Parameter berbagi dan waktu pada tautan tidak menentukan potongan.

Masukkan waktu mulai dan akhir dalam menit:detik atau jam:menit:detik, misalnya `00:12.500`. Tambahkan hingga 64 rentang berurutan tanpa tumpang tindih. Pilih **Terapkan rentang ke MP4 galeri** jika memiliki salinan lengkap yang boleh diedit dengan acuan waktu yang sama. Pastikan file cocok dengan tautan. Aplikasi memeriksa durasi file dan menggabungkan rentang di editor. Referensi YouTube disimpan bersama proyek lokal. Impor biasa dari galeri tetap tersedia saat metadata tidak dapat dimuat.

### Dari tautan YouTube ke proyek AI di Android

1. Di **Pengaturan → Penyedia AI**, simpan kunci. Pilih model analisis momen di **Model AI**. Model transkripsi diperlukan jika ingin memakai audio saat caption tidak tersedia atau membuat subtitle di editor.
2. Buka **Beranda → YouTube**, tempel tautan video publik, lalu ketuk **Analisis dengan AI**.
3. Pilih bahasa caption atau biarkan otomatis. Kosongkan waktu untuk menganalisis seluruh caption, termasuk video lebih dari satu jam. Batas pemrosesan adalah 40.000 baris dan 550.000 karakter data caption terserialisasi. Untuk bagian tertentu, isi rentang dengan format `mm:ss` atau `hh:mm:ss`. Aktifkan izin transkripsi audio bila diperlukan. Pilih target durasi (Auto, 15, 30 atau 60 detik) dan jumlah maksimal (Auto, 1, 3 atau 5 klip). Tinjau alamat penyedia dan simulasi tarif. Nyatakan bahwa kamu memiliki hak atau izin membuat klip dan mengirim data tersebut, lalu ketuk **Setuju dan analisis**.
4. Tetap buka aplikasi. Tinjau waktu, skor dan alasan setiap rekomendasi. Ketuk **Pratinjau** untuk memutar rentang di pemutar sematan YouTube. Pratinjau juga tersedia untuk rentang manual. Pemutar membutuhkan internet dan izin sematan dari pemilik video. Awal dibulatkan ke bawah dan akhir ke atas dalam detik. Perkiraan biaya muncul jika tarif model tersedia. Tagihan akhir ditentukan penyedia.
5. Pilih hasil yang diinginkan dan ketuk **Impor jadi proyek**. Setiap klip yang selesai diimpor langsung muncul di **Proyek**. Jika impor terputus, pilih **Lanjutkan impor** di panel yang sama untuk menyimpan sisa pilihan. **Buka Proyek** menutup hasil dan membawa kamu ke daftar proyek. Caption YouTube hanya dipakai untuk mencari momen. Untuk membuat subtitle, transkripsikan audio klip dari editor Ngeklip lalu pilih **Auto Caption → Buat subtitle dari transkrip**. Jika analisis sudah menggunakan transkripsi audio Ngeklip, klip memakai bagian transkrip tersebut. Impor memakai batas waktu asli.

Aplikasi meminta metadata dan caption bertiming lewat yt-dlp tanpa mengunduh video. Mode otomatis memprioritaskan trek asli bertanda `-orig`, lalu Indonesia dan Inggris. AI menerima teks dan waktu pada rentang terpilih. Saat tersedia, data **Most Replayed** memberi petunjuk tambahan per frasa. Grafik dan nilai 0–100 menunjukkan intensitas relatif pemutaran ulang, bukan jumlah penonton.

Tanpa caption yang dapat dipakai, aplikasi berhenti kecuali pengguna telah mengizinkan transkripsi audio. Pengambilan audio dibatasi hingga 1 jam dan 128 MB. Untuk rentang khusus, waktu hasil tetap mengacu ke video asal. Salinan audio sementara dihapus setelah transkripsi. Pratinjau tidak membuat MP4 lokal. Ngeklip mengambil file video per rentang saat impor.

Jika analisis teks terputus, biarkan panel terbuka. Setujui kembali untuk melanjutkan dari bagian yang gagal tanpa mengirim ulang audio. Mengganti target durasi atau jumlah klip akan mengulang analisis teks. Jika transkripsi belum selesai, percobaan berikutnya mengulang pengambilan audio dan transkripsi. Permintaan yang sudah masuk mungkin tetap ditagih.

### Pengambilan rentang dengan yt-dlp di Android

Buka **YouTube → Periksa tautan**, isi rentang waktu, lalu pilih **Ambil dan buka di editor**. Setelah konfirmasi, HP menghubungi YouTube langsung tanpa server Ngeklip, login atau cookie pengguna. Gunakan hanya untuk sumber yang diizinkan. Dukungan video publik bergantung pada akses yang diberikan YouTube. Jika akses ditolak, gunakan jalur MP4 galeri.

Build debug dan rilis memakai [youtubedl-android](https://github.com/yausername/youtubedl-android) 0.18.1, FFmpeg dan [yt-dlp 2026.12.12](https://github.com/yt-dlp/yt-dlp/releases/tag/2026.12.12). Build pertama membutuhkan koneksi ke Maven Central dan GitHub. Gradle memeriksa SHA-256 sebelum mengemas yt-dlp. Setelah melakukan prebuild, pastikan `expo.useLegacyPackaging=true` agar Android mengekstrak runtime. Expo Go tidak menyertakan runtime ini.

Maksimal 13 rentang, masing-masing hingga 5 menit, diproses berurutan hingga 720p. yt-dlp meminta potongan dengan `--download-sections`. Jumlah byte jaringan aktual dapat melebihi ukuran hasil. File kerja dibersihkan setelah pekerjaan selesai. Potongan yang berhasil masuk ke penyimpanan privat proyek agar bisa dibuka ulang. Penghapusan proyek memeriksa referensi media bersama.

Android memakai ulang informasi stream satu video publik hingga 20 menit. Saat pemotongan cepat menghasilkan durasi yang meleset lebih dari 250 ms atau bingkai pertama gagal dibaca, aplikasi mencoba pemotongan presisi. Setelah dua kegagalan validasi berturut-turut, klip berikutnya dari stream yang sama langsung memakai pemotongan presisi.

Jika pengambilan terputus, biarkan panel terbuka dan lanjutkan impor. Klip yang sudah tersimpan di Proyek tetap tersedia setelah panel ditutup.

Pengambilan manual dan analisis AI aktif di kedua varian Android. Pengguna mengonfirmasi izin untuk sumber yang dipilih sebelum pengambilan.

## Ekspor ke galeri

Jalankan `npm run android` untuk memasang build pengembangan yang memuat Kotlin Media3. Untuk menyambungkan ulang build yang sudah terpasang, gunakan `npx expo start --dev-client`. Expo Go dapat dipakai untuk mengedit, tetapi tidak menyertakan modul ekspor Ngeklip.

Buka **Editor → Ekspor**, pilih 720p atau 1080p, batas 24/30/60 fps dan bitrate otomatis atau 4/8/12 Mbps. Ketuk **Simpan ke galeri** untuk mulai. Ekspor bisa berjalan di latar belakang. Izinkan notifikasi untuk memantau progres atau membatalkan ekspor. Perangkat menentukan konfigurasi encoder yang tersedia. FPS sumber yang lebih rendah tidak dinaikkan secara sintetis. Misalnya, potongan 4 detik dari Senja 24 fps dengan batas 30 fps menghasilkan 96 frame. Mulai dengan 720p pada HP kelas menengah. Di Android 10 atau lebih baru, hasil disimpan di **Movies/Ngeklip**. Ekspor tautan langsung dapat memakai data hingga sebesar video sumber.

Selama ekspor, Ngeklip menyimpan satu permintaan render di penyimpanan privat aplikasi. Jika proses Android terhenti, buka Beranda untuk memilih **Ekspor ulang** dari awal atau **Abaikan**. Sumber asli harus masih tersedia. Permintaan dihapus setelah ekspor selesai, dibatalkan, gagal atau diabaikan.

Tautan MP4 harus HTTPS langsung dan mendukung HTTP Range. Pemeriksaan awal meminta 12 byte pertama dan memeriksa status 206, rentang, ukuran, jenis media serta header ftyp. Jika server mengabaikan Range atau mengalihkan permintaan, pilih tautan langsung lain atau impor video dari galeri. Pemutar memeriksa kompatibilitas media. Gunakan URL publik tanpa token rahasia karena proyek menyimpan URL di SQLite. Tautan yang kedaluwarsa perlu diperbarui di sumbernya.

### Navigasi alat editor

Di timeline ringkas, ketuk blok untuk membuka pintasan sesuai jenisnya. Ketuk lagi untuk membuka panel lengkap. **Fokus** menyesuaikan zoom dengan blok. **Sebelum** dan **Sesudah** melompat antarpenanda. Geser penggaris untuk berpindah waktu, cubit untuk zoom dan aktifkan magnet agar posisi putar mendekati batas blok. **Belah** membagi blok di posisi putar. Untuk subtitle, pilih kalimat dengan setidaknya dua kata.

Di **Teks → Subtitle**, gunakan **Cek berikutnya** untuk mencari subtitle yang sulit dibaca. Peringatan muncul di atas 20 karakter per detik, 32 karakter sebaris, dua baris, atau saat teks berpotensi bertumpuk. Ambang ini adalah panduan editor. Koreksi tetap manual. Kartu di **Teks → Animasi → Galeri** memakai kalimat aktif atau contoh terdekat yang berisi teks.

### Pembicara dan tata letak

Di **Klip → Kamera → Auto Reframe · Pembicara**, pilih MP4 lokal dengan rentang sumber 0,5–120 detik pada Android 8.1+. Aplikasi memperkirakan pembicara dari posisi wajah dan gerak mulut di perangkat. Periksa hasil saat orang saling menyela atau wajah tertutup.

Di **Visual → Bingkai → Tata letak cerdas**, pilih video utama dan PiP, lalu pilih Gaming, Podcast atau Reaction. Sisi otomatis mempertimbangkan letak teks, gambar dan PiP lain. Pilih **Sisi sebaliknya** untuk membalik posisi. Preset mengubah bingkai utama dan PiP terpilih. Urungkan untuk mengembalikan bingkai sebelumnya.

### Pustaka kreator

Katalog daring memakai JSON dan audio WAV dari penyimpanan HTTPS. Bucket Supabase Ngeklip sudah diuji dengan bunyi sintetis. Paket beta berisi 24 efek dan 6 musik instrumental masih dalam tahap pemeriksaan privat. Buka `dist/catalog-review/beta.html` untuk meninjau pilihan lokal. Tanpa konfigurasi, pustaka pribadi dan efek bawaan tetap berfungsi. Lihat [panduan kurasi dan penerbitan](docs/KATALOG-AUDIO.md) untuk menyiapkan katalog.

- **Audio → Tambah → Pustaka suara** memuat musik milik pengguna dan efek suara. Pratinjau, cari, tandai favorit atau pakai suara pada posisi putar. Ngeklip Library menyediakan delapan efek suara sintetis.
- Tab **Myinstants** membuka situs sumber dan menerima impor manual dengan konfirmasi izin. Pencarian hanya mencakup file lokal dari tab itu. Belum ada pencarian atau pengunduhan otomatis lewat API.
- **Visual → Gambar → Aset kreator** menyediakan stiker, emoji, gambar dan GIF pengguna. GIF dibatasi 4 MiB, 6 detik dan 1280 piksel per sisi. Animasi diambil hingga 48 frame dan diputar berulang.
- Pustaka pribadi menyimpan hingga 64 file. Pemakaian aset membuat salinan mandiri untuk proyek agar penghapusan dari pustaka tidak merusak proyek yang sudah tersimpan.

### Grup alat

Ketuk objek di timeline untuk membuka alat yang sesuai. Ketuk **Timeline** untuk kembali ke trek dan menyembunyikan baris subalat. Lima grup tetap bisa diakses di bagian bawah.

| Grup | Alat |
| --- | --- |
| Klip | Potong video utama, Susun, Kecepatan dan Kamera. Saat PiP dipilih, Masker dan Latar menggantikan Kecepatan dan Kamera. |
| Visual | Bingkai dan keyframe, Warna, Efek, Gambar |
| Teks | Manual (Tulis, Gaya, Lapisan), Transkrip, Subtitle dan Animasi |
| Audio | Tambah dan Mixer. Pilih trek tambahan untuk mengakses Waktu dan Beat. |
| AI | Analisis momen dan pembuatan klip dari transkrip |

Ketuk grup aktif untuk kembali ke timeline. Pilih blok video, PiP atau gambar untuk mengatur posisi dengan satu jari atau skala dan rotasi dengan dua jari di kanvas. Ketuk **Crop** lalu tarik sisi atau sudut. Untuk teks manual, buka **Teks → Manual → Gaya → Crop teks**. Gerakan pada video dengan keyframe diterapkan ke seluruh rangkaian pose lapisan tersebut.

Ketuk blok subtitle untuk mengoreksi kalimat. Geser bagian tengah untuk mengatur posisi waktu atau tarik tepinya untuk memangkas durasi. Saat magnet aktif, garis bantu menunjukkan pertemuan tepi klip dengan penanda. Perbesar timeline untuk memilih frasa pendek.

Pegangan sudut pada video dan gambar mengatur skala dengan satu jari. Tarik ↻ untuk memutar. Untuk crop langsung di kanvas, tekan lama teks manual terpilih, tarik batasnya lalu ketuk **Selesai**. Setiap gerakan selesai bisa diurungkan satu kali.

### Facecam saat impor

Saat mengimpor satu MP4 lokal dari galeri atau klip unduhan YouTube, Ngeklip memeriksa lima frame di perangkat. Deteksi memerlukan Android 8.1+, video lanskap selebar minimal 480 piksel, durasi minimal 1,5 detik dan satu rentang berkelanjutan. Wajah kecil yang stabil di sudut serta detail dan gerakan di tengah gambar menjadi petunjuk gameplay. Deteksi ini bisa keliru atau melewatkan wajah.

Jika cocok, editor membuka video utama dengan potongan tengah dan satu PiP **Facecam** dari file yang sama. Hanya video utama yang menyumbang audio. Pilih Facecam di **Klip → Susun** atau **Visual → Bingkai** untuk mengoreksi area sumber atau **Kembali ke satu lapisan**. Trim sederhana mengikuti video utama selama rentangnya masih terhubung. Setelah perubahan kecepatan atau pemotongan beberapa bagian, periksa ulang sinkronisasi PiP.

### Animasi lapisan dan audio

Di **Visual → Efek → Animasi lapisan**, pilih video, PiP, gambar atau teks manual. Gabungkan fase **Masuk**, **Keluar** dan **Ulang** dengan durasi 0,1–3 detik serta intensitas 10–100%. Pada lapisan pendek, waktu masuk dan keluar dipersingkat secara proporsional. Untuk gerakan mengikuti musik, tampilkan penanda di **Audio → Beat** lalu pilih **Ulang → Ketukan**. Penanda berasal dari trek pertama yang terdengar dan memiliki penanda aktif.

Di **Audio → Mixer**, atur Jernih, Bas, Telepon, Gema atau Ruang beserta intensitas per trek. **Redam bising** mengurangi dengung rendah dan suara pelan saat jeda. Mulai dari Ringan agar ucapan lembut tetap terdengar.

### Efek video

Buka **Visual → Efek**, arahkan posisi putar, lalu pilih preset untuk melihat contoh pada poster Senja di perangkat yang mendukung pratinjau. Ketuk bintang untuk menyimpan favorit di perangkat atau **Terapkan** untuk menambahkan blok. Geser blok pada trek efek untuk memindahkannya atau tarik tepinya untuk mengubah durasi. Panel efek juga mengatur intensitas dan urutan penerapan. Efek pertama dalam daftar diproses lebih dulu.

Di **Salin**, pilih **Salin atribut**, pindah ke blok lain dengan panah dan ketuk **Tempel di sini**. Preset dan intensitas diganti dalam satu langkah. Waktu dan urutan blok tujuan tetap.

| Kategori | Preset |
| --- | --- |
| Retro | VHS, Film Grain, Old TV |
| Digital | Glitch, RGB Split, Pixelate |
| Gerak | Shake, Pulse, Zoom Punch |
| Sinematik | Bloom, Vignette, Cinematic Bars |
| Gaming | Impact Flash, Hit Shake, Speed Lines |
| Blur | Gaussian Blur, Motion Blur |

Efek mengikuti waktu hasil edit dan bisa melintasi sambungan video utama dengan klip tambahan. PiP, gambar, dan teks tetap terpisah. Satu proyek menampung hingga 32 blok dengan maksimal empat efek bersamaan. Jika pemangkasan membuat blok berada di luar durasi video, pilih kembali blok itu di panel untuk mengatur waktunya.

Pratinjau langsung memerlukan Android 13 atau lebih baru dan APK yang memuat modul efek. Di Android versi sebelumnya, efek diterapkan saat ekspor MP4. Beberapa preset seperti Impact Flash dan Glitch menghasilkan kilatan.

### Transisi antarklip

Belah video di **Klip → Potong** atau tambah klip di **Klip → Susun**. Ketuk **+** di atas sambungan pada timeline. Ikon di kiri baris transisi membuka sambungan terdekat dari posisi putar. Jika beberapa sambungan berdekatan, perbesar timeline atau gunakan panah di panel transisi.

Pilih Pudar, Larut piksel, Geser, Sapu, Zoom, Kilatan, Buram atau Putar. **Tanpa** menghapus efek. Atur durasi 0,1–2 detik lalu pilih **Terapkan** atau **Terapkan dan putar**. Aktifkan **Semua sambungan** untuk menerapkan satu pengaturan ke seluruh rangkaian. Satu langkah urungkan memulihkan pengaturan sebelumnya.

Efek melekat pada klip yang masuk. Setengah durasi dipakai pada tiap sisi sambungan dan dibatasi separuh panjang klip terpendek setelah pengaturan kecepatan. Larut piksel melewati hitam. Buram memakai zoom dan pudar pada Android sebelum versi 12. Video tidak ditumpuk, sehingga durasi hasil, audio dan waktu subtitle tetap sama. Kontrol pudar di kedua ujung klip tetap tersedia secara terpisah.

### Animasi subtitle

Gunakan proyek yang sudah memiliki subtitle atau buat subtitle melalui **Teks → Subtitle**. Buka **Teks → Animasi → Galeri**, pilih preset dan tekan **Ulang** untuk memutar contoh. **Terapkan semua** menyimpan gaya ke seluruh trek subtitle. Pilih **Statis** di Gerak untuk menonaktifkan animasi.

- **Gerak** menawarkan Pop, Pantul, Pudar, Geser naik, Geser turun, Perbesar, Perkecil, Ketik, Karaoke, Sorot kata, Neon dan Ketukan.
- **Galeri** memadukan gerak dan tampilan dalam Kata emas, Pop tebal, Neon ungu, Karaoke, Mesin tik, Sinema, Pantul dan Terbit.
- **Atur** menampilkan durasi, intensitas, kurva gerak atau warna aksen sesuai efek.
- **Milikku** menyimpan hingga 30 kombinasi gaya dan animasi di perangkat tanpa isi subtitle, transkrip atau video.

Karaoke dan Sorot kata memakai waktu per kata saat teks cocok dengan transkrip. Jika tidak, aplikasi membagi durasi frasa secara merata. Ketukan memakai penanda aktif dari trek tambahan bersuara pertama. Jalankan deteksi melalui **Audio → Beat**. Ekspor animasi memerlukan APK Android dengan modul subtitle tahap 23A.

## Progres terhadap spesifikasi

| Bagian | Sudah dibuat | Pekerjaan berikutnya |
| --- | --- | --- |
| Fondasi | Router, SQLite dan migrasi awal, modul Kotlin | Skema lengkap dan CI |
| Sumber media | Demo, impor galeri, pemeriksaan MP4 dan preview | Uji galeri di HP, HLS non-DRM, metadata lengkap, segmen sesuai timestamp dan cache |
| Render | Media3, H.264/AAC, layanan latar depan, pembatalan, ekspor ulang dan MediaStore | Pengujian lintas perangkat, fallback FFmpeg, antrean serial dan pemulihan dari titik terakhir |
| Editor | Teks bertiming, gestur, split, zoom, simpan otomatis, undo/redo, timeline multisumber, teks lintas klip, multiklip, PiP dengan masker, blend mode, chroma key dan pemisahan orang, gambar, audio multitrack, rekam narasi, ducking, Beat Sync, transisi pudar, kurva kecepatan, keyframe multipoin, pelacakan titik, stabilisasi translasi, filter dan koreksi warna | Uji enam trek bersamaan dan sinkronisasi video panjang |
| AI | Kunci pribadi, pilihan model, simulasi biaya, transkripsi bertiming video lokal, navigasi teks, Auto Caption hingga ekspor dan pembuatan proyek dari momen pilihan | Verifikasi penyedia dengan kunci aktif |
| Komunitas | Katalog dan interaksi demo lokal | Publikasi, sinkronisasi dan moderasi melalui Supabase |
| Monetisasi dan rilis | [Rencana Clipper dan Nova](docs/MONETISASI.md) serta [riset pustaka kreator](docs/PUSTAKA-KREATOR.md) | Iklan pascaekspor, keanggotaan, pembelian supporter, pengujian dan rilis |
| YouTube VOD | Metadata oEmbed, pilihan rentang, MP4 lokal dan impor momen AI dengan yt-dlp di debug dan rilis | Uji alur lengkap dengan penyedia AI nyata |

## Pengembangan

- `npm run typecheck` dan `npm test` memeriksa tipe, validasi proyek, dan operasi SQLite.
- `npx expo export --platform android` memeriksa bundel JS dan aset.
- `npm run android` membuat dan memasang build pengembangan dengan Android SDK dan JDK 17. Modul Kotlin memeriksa sumber MP4 di build ini. Expo Go menggunakan expo/fetch.
- **Pengaturan → Pratinjau video → Resolusi pratinjau** menawarkan Otomatis, 360p, 540p dan 720p. Untuk kanvas 9:16, pilihan ini membatasi sisi pendek komposisi video di editor dan template. Area yang lebih kecil tetap mengikuti ukuran layar. Teks, panduan, koordinat sentuh dan resolusi ekspor tetap terpisah. Dekoder masih membaca video asli tanpa membuat salinan beresolusi rendah.
- Otomatis memilih 360p saat RAM total ≤ 4.608 MiB, memori tersedia < 1.024 MiB, perangkat melaporkan memori rendah atau data tidak tersedia. Pada RAM total ≤ 6.656 MiB atau memori tersedia < 2.048 MiB, batasnya 540p. Perangkat lain memakai 720p. PiP, efek aktif atau lebih dari satu lapisan gambar menurunkan batas satu tingkat hingga minimal 360p. Memori diperiksa saat pratinjau dibuka.
- UI memakai poster statis, daftar proyek bertahap, dan satu pemutar untuk satu klip. Ketika RAM total ≤ 4.608 MiB, memori tersedia < 1.024 MiB, Android melaporkan memori rendah atau pembacaan gagal, target buffer utama Hemat/Seimbang/Lancar masing-masing 4/8/12 MiB dan 3/6/9 detik. Pada perangkat lain targetnya 8/16/32 MiB dan 6/12/20 detik. Pemutar tambahan memakai target 2 atau 4 MiB per lapisan. Target ini tidak mencakup memori grafis dan dekoder. Pratinjau senyap di Android menonaktifkan trek audio. Saat video diputar, editor memakai kembali blok timeline, thumbnail dan kontrol yang belum berubah. Lapisan bergerak tetap mengikuti waktu pemutaran. Ekspor Android menetapkan waktu akhir trek video dari durasi hasil potongan. Ukur penggunaan RAM, frame yang terlewat, latensi seek dan sinkronisasi audio pada build rilis, termasuk ketika beberapa layer aktif. Kualitas ekspor ditentukan terpisah.

## Uji ketepatan ekspor 24J

Gunakan FFmpeg di PATH atau isi variabel lingkungan `FFMPEG` dengan lokasi programnya. Buat video sintetis berisi kilatan dan klik berkala.

```sh
node scripts/export-timing.mjs generate Ngeklip24JPulse.mp4
```

Gunakan template **Senja Bergerak** dua kali dengan **Demo Senja** dan video sintetis tadi. Ekspor masing-masing 4 detik pada 1080p dengan batas 30 fps. Salin kedua hasil ke komputer dan sesuaikan nama berkas pada perintah berikut.

```sh
node scripts/export-timing.mjs senja hasil-senja.mp4
node scripts/export-timing.mjs pulse hasil-pulse.mp4
```

Pemeriksaan menghitung frame, memeriksa waktu tampil tiap frame dan membandingkan empat klik dengan kilatan. Batas selisih yang diterima adalah satu frame keluaran. Pengukuran dilakukan pada isi MP4.
