# djukirotech — Keyboard Warrior

Game pertarungan stickman berbahasa Indonesia: ketik kata lawan untuk menyerang, baca ancang-ancang musuh, lalu meloncat atau mengelak saat serangan datang. Dibuat oleh **djukirotech** menggunakan React, TypeScript, Vite, Canvas 2D, dan Web Audio API. Permainan berjalan di browser tanpa backend, login, atau iklan.

**Khusus desktop/laptop dengan keyboard fisik.** Pengunjung HP dan tablet mendapat pemberitahuan untuk membuka game melalui komputer. Arena dan kontrol permainan tidak dimuat pada perangkat tersebut, termasuk saat layar diputar ke landscape. Jendela browser desktop tetap bisa diperkecil.

## Fitur

- **Tembak dan Tinju**, masing-masing dengan animasi dan efek suara yang sesuai. Mode Tembak ditandai ikon pistol.
- **By One dan Keroyokan**, bisa digabungkan dengan kedua gaya bertarung serta tema **Netizen ID** atau **IT**.
- Musuh memberi tanda sebelum menyerang; tersedia lompatan, merunduk, dan langkah mundur tanpa cooldown.
- **Ulti di semua mode**, termasuk melawan satu musuh atau boss. Energi penuh membuka kata khusus dengan batas mengetik **8 detik**.
- Level bertahap, boss mulai level 2, kombo, WPM, akurasi, dan rekor pribadi.
- Layar penuh khusus panel pertarungan, termasuk skor, nyawa, level, ulti, dan kontrol.
- Musik perang acak yang tetap berjalan saat jeda, bantuan, dan pergantian level.

## Menjalankan proyek

Gunakan Node.js **20.19+ atau 22.12+** dan npm.

```bash
npm install
npm run dev
```

Buka alamat yang ditampilkan Vite, biasanya `http://localhost:5173`. Gunakan keyboard fisik untuk mengetik; tombol menghindar, ulti, jeda, suara, dan layar penuh juga bisa diklik.

| Perintah           | Kegunaan                                                   |
| ------------------ | ---------------------------------------------------------- |
| `npm run dev`      | Menjalankan server pengembangan                            |
| `npm run build`    | Memeriksa TypeScript dan membuat build produksi di `dist/` |
| `npm run preview`  | Membuka pratinjau build produksi                           |
| `npm test`         | Menjalankan tes aturan permainan dan pemutar audio         |
| `npm run test:e2e` | Menjalankan tes browser Chromium dengan Playwright         |

Sebelum menjalankan tes browser untuk pertama kali:

```bash
npx playwright install chromium
```

## Deploy ke Vercel dan statistik pengunjung

Vercel Web Analytics sudah dipasang melalui `@vercel/analytics/react` di `src/main.tsx` untuk mencatat pengunjung dan tampilan halaman setelah deploy.

1. Push proyek ke repository Git, lalu impor repository tersebut sebagai proyek di Vercel.
2. Gunakan preset **Vite**, build command **`npm run build`**, dan output directory **`dist`**, lalu deploy.
3. Di dashboard proyek Vercel, buka **Analytics** dan klik **Enable**. Jika diaktifkan setelah deploy pertama, deploy ulang agar konfigurasi Analytics ikut diterapkan.
4. Kunjungi alamat hasil deploy. Setelah ada kunjungan yang tercatat, lihat statistik melalui menu **Analytics** pada proyek tersebut.

Integrasi ini tidak memerlukan API key atau environment variable tambahan. Setelah repository terhubung, push berikutnya ke branch produksi akan memicu deployment otomatis. Panduan: [Vercel Web Analytics](https://vercel.com/docs/analytics/quickstart).

## SEO dan Google Search Console

Halaman sudah dilengkapi judul dan deskripsi game, metadata berbagi tautan, bahasa Indonesia, data terstruktur `VideoGame`, serta deskripsi HTML awal agar isi game tetap dapat dibaca sebelum JavaScript berjalan. Saat build, proyek juga menghasilkan `robots.txt` yang mengizinkan crawling.

Di Vercel, canonical URL, `og:url`, dan **`sitemap.xml`** otomatis mengikuti `VERCEL_PROJECT_PRODUCTION_URL`. Pastikan **Enable access to System Environment Variables** aktif pada pengaturan Environment Variables Vercel. Domain preview tidak dijadikan canonical. Untuk memilih domain utama sendiri, tambahkan **`SITE_URL`** di Environment Variables, berisi alamat lengkap seperti `https://game.domain-anda.com`, lalu deploy ulang.

Untuk build lokal, salin `.env.example` ke `.env.local` dan isi `SITE_URL` jika ingin menghasilkan sitemap. Tanpa domain yang diketahui, build tetap berjalan; canonical dan sitemap tidak dibuat agar tidak menggunakan alamat contoh.

Setelah website online:

1. Buka [Google Search Console](https://search.google.com/search-console), lalu tambahkan properti **URL prefix** sesuai alamat utama website.
2. Untuk metode **HTML file**, simpan file yang diunduh dari Google ke folder **`public/`**, dengan nama dan isi persis dari Google. File `public/googleff4dd924d21c0105.html` sudah disertakan untuk verifikasi game ini. Commit dan push file tersebut, tunggu deployment Vercel **Ready**, lalu buka `/googleff4dd924d21c0105.html` pada domain game. Setelah isi file tampil, klik **Verify** di Search Console. Pertahankan file ini agar Google dapat memverifikasi ulang kepemilikan.
3. Buka **Sitemaps** dan kirim alamat `sitemap.xml` pada domain utama.
4. Gunakan **URL Inspection** untuk memeriksa halaman utama dan memilih **Request Indexing**.

Alternatifnya, gunakan metode **HTML tag**: salin hanya nilai `content` dari tag Google ke Environment Variable **`GOOGLE_SITE_VERIFICATION`** di Vercel, lalu deploy ulang sebelum menekan **Verify**. Metode HTML file cukup memakai file di `public/`.

SEO membantu Google memahami dan menemukan halaman. Google menentukan proses serta waktu pengindeksan; hasil pencarian tidak langsung muncul setelah deploy. Panduan: [Google SEO Starter Guide](https://developers.google.com/search/docs/fundamentals/seo-starter-guide), [Search Console](https://developers.google.com/search/docs/monitor-debug/search-console-start/), dan [variabel sistem Vercel](https://vercel.com/docs/environment-variables/system-environment-variables).

## Cara bermain

1. Pilih gaya **Tembak** atau **Tinju**.
2. Pilih **By One** untuk satu lawan setiap giliran, atau **Keroyokan** untuk beberapa lawan sekaligus.
3. Pilih tema **Netizen ID** atau **IT**, lalu klik **MULAI PERANG**.
4. Ketik huruf awal kata lawan untuk mengunci target, kemudian selesaikan katanya. Huruf besar/kecil sama dan spasi tetap perlu diketik.
5. Hindari serangan balik dan kalahkan seluruh lawan sesuai progres level. Klik **Lanjut Level** untuk menghadapi lawan berikutnya yang lebih jago.

### Tema dan bank kata

Tersedia **1.530 kata dan kalimat**. Setiap kategori diacak tanpa mengulang sampai seluruh antreannya habis. Kata lawan biasa mengikuti panjang kata pada level; bot membawa frasa dan boss membawa kalimat panjang.

| Tema           | Lawan biasa | Bot | Boss | Total |
| -------------- | ----------: | --: | ---: | ----: |
| **Netizen ID** |         424 | 172 |   96 |   692 |
| **IT**         |         536 | 219 |   83 |   838 |

**Netizen ID** berisi slang dan candaan sehari-hari, misalnya `SALDO TIPIS`, `DOMPET MODE PESAWAT`, `GAJI NUMPANG LEWAT`, dan `JEMPOLMU LEMBUR OTAKMU MASIH CUTI`.

**IT** khusus teknologi: coding, bug, server, jaringan, database, hardware, dan keamanan. Contohnya `API`, `GIT`, `CSS GALAU`, `SERVER MINTA LIBUR`, `TYPESCRIPT MINTA KEPASTIAN`, dan `FIX SATU BUG MALAH BUKA CABANG TIGA`. Ketiga jenis lawan memakai kamus IT tersendiri; frasa tetap utuh dan tidak dipecah menjadi kata umum. Label boss, tulisan saat lawan kalah, dan kata ulti ikut menyesuaikan tema.

### Kontrol

| Tombol / tindakan            | Fungsi                                                                       |
| ---------------------------- | ---------------------------------------------------------------------------- |
| Huruf dan spasi              | Mengunci target dan menyerang lewat ketikan                                  |
| **↑** / **Meloncat**         | Melompat selama 0,72 detik                                                   |
| **↓** / **Runduk**           | Merunduk selama 0,52 detik                                                   |
| **←** / **Mundur**           | Mengelak ke belakang selama 0,52 detik                                       |
| **Tab**                      | Melepas target tanpa menghapus progres; saat mengetik ulti, membatalkan ulti |
| **Enter** / **Siapkan ulti** | Membuka kata ulti jika energi 100%                                           |
| **Backspace**                | Menghapus satu huruf pada kata ulti                                          |
| **Esc** / tombol jeda        | Menjeda atau melanjutkan pertarungan                                         |
| Ikon empat sudut             | Masuk atau keluar layar penuh khusus pertarungan                             |
| Ikon suara                   | Membisukan atau mengaktifkan seluruh suara                                   |

Hindaran tidak memiliki cooldown. Klik atau tekan lagi saat masih bergerak untuk menyiapkan gerakan berikutnya setelah mendarat. Target, progres kata, kombo, dan akurasi tetap tersimpan saat menghindar. Huruf **P** digunakan untuk mengetik kata.

Saat layar penuh, **Esc** keluar dari layar penuh sekaligus menjeda. Permainan juga otomatis dijeda ketika tab disembunyikan atau jendela kehilangan fokus. Jika fitur fullscreen browser tidak tersedia, panel pertarungan diperbesar memenuhi jendela.

### Mode Tembak

Setiap huruf benar meluncurkan peluru kuning berjejak terang dari keyboard. Peluru terakhir berwarna merah dan lebih besar; musuh terpental ketika peluru tersebut mengenai sasaran.

Musuh menembak dari posisi tetap, dengan animasi napas, bidikan, recoil, dan reaksi terkena peluru. Garis merah serta meter ancang-ancang memberi peringatan selama **1,3 detik** sebelum tembakan. Peluru biru musuh melaju **420–520 piksel/detik**, dengan maksimal dua penembak dan tiga peluru berbahaya aktif sekaligus. Dalam Keroyokan, penembak menempati slot berbeda dan slot kosong digunakan kembali setelah lawan tumbang.

### Mode Tinju

Huruf benar menjadi jab kiri/kanan; kata selesai menjadi pukulan KO. Pemain melawan musuh terdepan di ring, sedangkan musuh di belakang menunggu giliran.

Musuh memberi ancang-ancang **1,1 detik**, lalu mengayun selama **0,9 detik**. Benturan terjadi setelah **0,6 detik** ayunan. Tunggu tanda **HINDARI SEKARANG**, lalu menghindar. Hitung mundur HUD menunjukkan waktu sampai benturan. Typo mempercepat persiapan musuh, sedangkan jab yang mengenai sasaran bisa memotong serangan balik.

Serangan musuh mengurangi satu dari lima mental. Setelah terkena serangan, pemain terlindungi selama **0,65 detik** agar beberapa serangan bersamaan tidak langsung menghabiskan mental. Peluru yang sudah meluncur tetap berbahaya meskipun penembaknya kalah; seluruh peluru musuh dibersihkan saat target level selesai.

## Ulti di semua mode

Ulti tersedia pada **By One dan Keroyokan**, untuk **Tembak maupun Tinju**, termasuk melawan boss.

1. Energi awal **100%**. Setiap huruf benar pada kata lawan mengisi **5%** energi, maksimal 100%.
2. Saat energi penuh, tulisan oranye **ULTI SIAP!** melayang di atas pemain dan tombol ulti aktif. Ulti bisa disiapkan kapan saja selama pertarungan berjalan, termasuk saat menunggu lawan berikutnya.
3. Tekan **Enter** atau klik **Siapkan ulti**, lalu ketik kata yang muncul. Tema **Netizen ID** memakai **BADAI**, **GEMPUR**, **GELORA**, atau **HANTAM**; tema **IT** memakai **REBOOT**, **HOTFIX**, **DEPLOY**, atau **ROLLBACK**. Kata berganti setiap ulti berhasil digunakan.
4. Selesaikan kata dalam **8 detik**. Meter waktu memerah pada dua detik terakhir. Typo mengulang progres kata; typo, Backspace, dan menekan Enter lagi tidak mengulang hitung mundur. Esc menjeda waktunya.
5. Kata selesai memicu ulti, menghabisi lawan di arena, membersihkan peluru dan serangan tertunda, memutar `ulti.mp3` sekali, serta menghabiskan energi. Kalahkan dan ketik lawan berikutnya untuk mengisi energi lagi.

Selama mengetik ulti, peluru, pukulan kedua pihak, pergerakan musuh, dan kedatangan lawan ditahan. Kontrol menghindar tetap tersedia dan musik perang tetap berjalan.

**Tab** membatalkan pengetikan ulti. Jika waktu habis, muncul **WAKTU ULTI HABIS!** dan pertarungan berlanjut. Energi dan progres target biasa tetap tersimpan untuk mencoba lagi. Energi tersisa juga berlanjut ke level berikutnya.

## Skor dan level

| Aksi                           | Poin dasar |
| ------------------------------ | ---------- |
| Huruf benar, termasuk spasi    | 10         |
| Menyelesaikan kata lawan biasa | 50         |
| Menyelesaikan kata bot         | 90         |
| Menyelesaikan kata boss        | 150        |

Poin dikalikan kombo saat itu. Setiap lima kata bersih menaikkan kombo; salah ketik mengembalikannya ke ×1. Menyelesaikan kata ulti juga memberi poin per huruf dan bonus lawan yang dikalahkan, tanpa menghitung ulang lawan yang sedang menerima finisher.

WPM dihitung dari karakter benar dibagi lima per menit aktif. Akurasi menghitung input huruf dan spasi, termasuk yang tidak menemukan target.

| Level | Nama             | Target lawan | Tantangan                                  |
| ----- | ---------------- | ------------ | ------------------------------------------ |
| 1     | Pemanasan        | 5            | Kata 3–5 huruf, tanpa bot atau boss        |
| 2     | Mulai Panas      | 6            | Kata 4–7 huruf, bot, boss di akhir         |
| 3     | Lawan Jago       | 7            | Kata 5–9 huruf dan serangan lebih cepat    |
| 4     | Mental Baja      | 8            | Bot lebih sering dan serangan lebih rapat  |
| 5     | Arena Legenda    | 10           | Lawan tercepat dan boss                    |
| 6+    | Legenda lanjutan | Hingga 16    | Kesulitan meningkat dengan batas kecepatan |

Level naik setelah target lawan terpenuhi dan pemain memilih **Lanjut Level**. Skor, WPM, akurasi, kombo, serta energi ulti berlanjut; pemain pulih satu mental, maksimal lima.

Keroyokan dibatasi tiga musuh aktif pada level 1 dan meningkat hingga delapan. By One tetap satu musuh aktif, dengan jeda 0,65 detik setelah lawan biasa tumbang; setelah ulti, lawan berikutnya masuk setelah 1,1 detik. Boss mulai muncul pada akhir level 2.

## Musik dan efek suara

Audio memakai file yang disediakan di folder `sound/`:

| File                           | Penggunaan                      |
| ------------------------------ | ------------------------------- |
| `tonjok.mp3`                   | Tinju dan benturan              |
| `tembak.mp3`                   | Tembakan                        |
| `menghindar.mp3`               | Meloncat, merunduk, atau mundur |
| `kalah.mp3`                    | Sekali saat mental habis        |
| `ulti.mp3`                     | Sekali saat kata ulti selesai   |
| `perang_1.mp3`, `perang_2.mp3` | Musik perang acak               |

Musik pertama dipilih acak. Saat lagu selesai, pemutar memilih lagu lain tanpa mengulang lagu yang sama berturut-turut. Untuk menambah pilihan, letakkan file MP3 bernama **`perang*.mp3`**, misalnya `perang_3.mp3`, di folder `sound/`; file otomatis masuk daftar pada pengembangan dan build berikutnya.

Musik berjalan selama pertarungan, jeda, bantuan, pengetikan ulti, layar level selesai, dan lanjut level. Membisukan suara menghentikan efek dan musik; mengaktifkannya kembali melanjutkan lagu yang sama dari posisi terakhir. Musik berhenti saat kembali ke menu atau pertandingan berakhir.

Web Audio API memuat dan menyimpan audio selama sesi, memangkas jeda kosong pada efek, membatasi efek bersamaan hingga delapan, serta membatasi dinamika volume. Musik dipertahankan utuh. Efek kalah dihentikan jika pemain langsung memulai ulang atau kembali ke menu. Semua MP3 disertakan dalam build produksi.

## Struktur proyek

```text
src/components/   HUD, ikon SVG, Canvas, kontrol, dan layar permainan
src/game/         Mesin permainan, renderer, animasi, partikel, dan pemutar audio
src/data/         Bank kata dan antrean acak tanpa pengulangan satu putaran
src/utils/        Penyimpanan, fokus dialog, dan pengaturan layar penuh
sound/            Musik dan efek suara MP3
public/           Favicon dan aset publik
tests/            Pengujian aturan permainan, audio, dan alur browser
```

Ilustrasi stickman dirender dengan Canvas; ikon antarmuka dibuat dengan SVG di `src/components/Icons.tsx`. Rekor dan pengaturan suara disimpan di `localStorage`. Jika penyimpanan diblokir, rekor tetap tersedia selama sesi. Font Google bersifat opsional dan memiliki fallback ke font sistem.
