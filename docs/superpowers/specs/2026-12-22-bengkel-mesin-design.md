# Portfolio Interaktif — "Bengkel Mesin"

- **Tanggal:** 2026-12-22
- **Status:** Draf, menunggu persetujuan
- **Menggantikan:** tampilan dan peta "Kota Neon" (`2026-10-15-kota-neon-design.md`). Kota Neon tetap tayang sampai pengganti ini siap.

Tanda **[usulan]** berarti keputusan perancang yang belum dibahas satu per satu dengan Miftahul dan boleh dikoreksi.

## 1. Tujuan

Halaman `/` menjadi pulau bengkel yang cerah, seperti mainan mekanik. Pengunjung bersepeda di jalan berkelok yang naik-turun, melewati enam area, dan mesin di tiap area hidup saat didekati.

**Yang diminta Miftahul**
- 3D yang lebih bagus dan lebih detail daripada sekarang.
- Memakai Claude 3D Builds untuk benda mekanis.
- Konsep baru, bukan kota neon: Bengkel Mesin.
- Peta yang variatif, bukan kotak-kotak: berkelok dengan tanjakan dan turunan.
- Ada mini game: Hidupkan Mesin Utama dan Balap Uji Coba.

**Alasan yang diasumsikan:** recruiter dan klien langsung terkesan, lalu mengingat portofolionya. Tema mesin juga menggambarkan pekerjaan membangun sistem.

**Kriteria sukses**
- Tidak ada benda utama yang terlihat seperti kotak polos dari jarak kamera normal.
- Keenam area bisa dibedakan dari siluetnya, tanpa membaca papan nama.
- Laptop kelas menengah ≥ 55 fps, HP kelas menengah ≥ 30 fps (sama dengan target lama).
- LCP `/` ≤ 2,5 detik di Lighthouse mobile. Kode dan model 3D tidak dimuat sebelum diperlukan.
- `lint`, `test`, `build`, dan `test:e2e` lulus.

**Bukan tujuan:** multiplayer, papan skor online, fisika rigid-body penuh, siklus siang-malam, editor peta, perubahan isi portofolio.

**Yang harus dihindari**
- Recruiter harus bermain dulu untuk melihat informasi.
- Suasana steampunk gelap dan serba cokelat.
- Pengunjung tersesat atau terjebak.
- Dunia yang indah tetapi berat di HP.

## 2. Pendekatan yang dipertimbangkan

**Konsep**

| Pilihan | Pertimbangan |
|---|---|
| **Bengkel Mesin (dipilih)** | Paling cocok dengan 3D Builds dan tema membangun sistem |
| Riau Mini | Personal, tetapi ketepatan detail budaya Melayu dianggap merepotkan |
| Kepulauan Melayang | Dramatis, tetapi temanya umum |

**Bentuk peta**

| Pilihan | Pertimbangan |
|---|---|
| A. Berkelok, datar | Paling cepat, pemandangan kurang dramatis |
| **B. Berkelok, naik-turun (dipilih)** | Ada titik pandang; gerak sepeda dan kamera harus mengenal ketinggian |
| C. Medan terbuka tanpa jalan | Bebas, tetapi mudah tersesat dan kereta kehilangan jalur |

**Pembuatan model**

| Pilihan | Pertimbangan |
|---|---|
| Semua lewat kode | Ringan, tetapi benda mekanis sulit terlihat meyakinkan |
| Semua lewat 3D Builds | Boros kuota, berat, dan tidak cocok untuk medan serta efek cahaya |
| **Gabungan (dipilih)** | Benda mekanis dari 3D Builds; medan, bangunan, cahaya, dan pengendara lewat kode |

## 3. Dunia

### 3.1 Gaya visual: senja sinematik
> Diperbarui 2026-12-23, disetujui Miftahul. Gaya siang yang cerah dinilai terlalu kekanak-kanakan.
- Matahari rendah, bayangan panjang, awan senja, kabut tipis. Lampu jalan, jendela, dan menara menyala hangat.
- Warna dalam dan tenang: hijau tua, kayu gelap, batu, kuningan. Permukaan punya noda dan tekstur.
- Pohon rindang, kelapa, semak, dan rumput yang bergerak oleh angin. Pengendara berproporsi orang dewasa.
- Bloom dan vignette tipis di tier tinggi. Panel, kartu, dan minimap berlatar gelap.

### 3.2 Peta
Satu jalur lingkar mengelilingi danau, dengan satu jembatan sebagai jalan pintas. Tidak ada jalan buntu dan tidak ada jalan bertumpuk, sehingga setiap titik (x, z) hanya punya satu ketinggian.

```
            [3 Jalur Perakitan]
           ╭──────~~~──────╮
 [2 Menara │               ╰──╮
  Gigi] ───╯   ( danau +      │ [4 Lapangan
     │       mesin utama )    │  Uji Mesin]
     ╰──╮    ╭───jembatan─────╯
        ├────╯        ╰───╮
 [1 Gerbang]              ├── [6 Menara Pos]
   MULAI ╰──[5 Ruang Gambar]──╯
```

- Luas kira-kira sama dengan sekarang (sekitar 300×300 unit), jadi satu putaran memakan sekitar 1–2 menit. [usulan]
- Beda tinggi 0–14 unit, kemiringan jalan maksimum 10%. Titik tertinggi ada di Jalur Perakitan dan menjadi titik pandang ke seluruh pulau. [usulan]
- Pengendara boleh keluar jalan ke rumput, tetapi lebih lambat. Tepi danau dan tepi pulau menahan sepeda, jadi tidak bisa jatuh. [usulan]

### 3.3 Enam area

| # | Area | Isi kartu (tetap) | Mesin yang hidup saat didekati |
|---|---|---|---|
| 1 | Gerbang Utama | Profil | Gerbang terbuka oleh roda gigi |
| 2 | Menara Gigi | Keahlian | Gigi bertuliskan teknologi, saling memutar |
| 3 | Jalur Perakitan | Pengalaman | Konveyor, satu stasiun per pekerjaan |
| 4 | Lapangan Uji Mesin | Proyek | Empat mesin, satu per proyek |
| 5 | Ruang Gambar | Pendidikan | Meja gambar raksasa menggambar blueprint |
| 6 | Menara Pos | Kontak | Surat meluncur lewat tabung |

- Jumlah gigi, stasiun, dan mesin mengikuti `src/content`. Tidak ada fakta yang dikarang.
- Gerbang tetap membuka kartu setiap kali dilewati, dalam urutan apa pun.
- Papan informasi tetap delapan buah, dua sisi, dengan isi yang sama. Tampilannya menjadi papan bengkel bercat dan blueprint.

### 3.4 Penghuni
> Diperbarui 2026-12-23, disetujui Miftahul: robot kurir menggantikan robot putar.
- **Empat kereta barang kecil** (lokomotif listrik dan dua gerobak) berjalan di lajur kiri mengelilingi pulau, tidak lewat jembatan. Bila sepeda menghalangi, kereta berhenti, membunyikan lonceng, lalu memutari sepeda yang tetap diam. Gerbang Utama terbuka juga untuk kereta.
- **Enam robot kurir**, satu per area, mondar-mandir di tepi jalan. Robot berhenti bila sepeda mendekat, dan bel membuat lenteranya menoleh dan berkedip.
- Selama Balap Senja dan Kurir Pos, kereta menunggu di tepi jalan.

### 3.5 Gerak
- Kontrol dan rasa berkendara di jalan datar tidak berubah.
- Sepeda mengikuti tinggi dan kemiringan jalan. Tanjakan mengurangi laju tertinggi hingga 20%, turunan menambah hingga 15%. Sepeda tidak pernah berhenti di tanjakan selama gas ditekan. [usulan]
- Kamera mengikuti ketinggian dengan halus dan tidak menembus tanah.

## 4. Permainan

> Ditulis ulang 2026-12-23. Miftahul menilai kelima permainan mesin kurang seru dan terlalu kekanak-kanakan, lalu memilih balap sepeda ditambah satu teka-teki. Rancangan di bawah **disetujui Miftahul pada 2026-12-23**; Balap Senja dibuat lebih dulu. Permainan mesin yang lama dihapus; bel di mesin kembali memunculkan pertunjukannya.

> Diubah 2026-12-23 atas permintaan Miftahul: Enter memulai permainan yang ditawarkan di suatu tempat; Spasi dan tombol bel hanya membunyikan bel dan tidak pernah memulai permainan. Di ponsel permainan dimulai dari tombol di panelnya.

Semuanya opsional. Informasi portofolio tidak pernah terkunci. Di bagian lain dokumen ini, "roda gigi" yang dikumpulkan dibaca sebagai lentera.

### 4.1 Balap Senja
- Satu putaran pulau dari garis start dekat Gerbang Utama, melewati titik wajib berupa gapura lentera. Di antara titik wajib, rute bebas: jalan utama, jembatan, atau jalan pintas di rumput.
- Enter di garis start memulai hitungan 3-2-1.
- Sprint memakai tenaga terbatas yang pulih saat mengayuh biasa. Rem sambil berbelok membuat sepeda menikung lebih tajam. Beberapa tanjakan pendek bisa dipakai melompat.
- Lawannya tiga pesepeda (Bayu, Citra, Damar) dan, bila diinginkan, bayangan rekor sendiri. Ada tiga level: Mudah, Sedang, Sulit; semuanya langsung terbuka. Lawan mematuhi aturan yang sama dengan pemain. Medali menurut posisi finis: 1 emas, 2 perak, 3 perunggu. Rekor disimpan terpisah per level. (Disetujui Miftahul 2026-12-23, menggantikan medali berdasarkan waktu.)
- HUD: waktu, selisih dengan rekor di tiap titik wajib, tenaga, dan tombol berhenti serta ulang cepat.

Angka yang dipakai (keputusan perancang, boleh dikoreksi):
- Sebelas gapura. Setelah satu putaran penuh, pengendara melewati garis start lagi lalu menyeberangi jembatan; garis akhirnya di ujung jembatan. Tambahan ini membuat jembatan punya peran.
- Lawan tercepat finis sekitar 68 detik di Mudah, 63 di Sedang, dan 59 di Sulit.
- Sprint penuh bertahan 5 detik dan pulih dalam 12 detik. Bila habis total, pulihnya lebih lambat dan sprint terkunci sampai 40%. Lompatan sungguhan mengembalikan 15%.
- Tombol R mengulang, Escape berhenti. Rekor dan bayangannya disimpan di perangkat pengunjung.

### 4.2 Kurir Pos
- Dari Menara Pos: antar lima paket ke alamat yang tersebar sebelum waktu habis. Urutan bebas, jadi pemain merencanakan rutenya sendiri.
- Bisa gagal bila waktu habis, dan bisa langsung diulang.

Rincian yang dipakai (keputusan perancang, boleh dikoreksi):
- Alamatnya diundi dari 21 rumah di tepi jalan. Undian dipilih supaya selalu mengambil rumah terdekat berarti memutar; rute terbaik perlu dipikirkan.
- Paket diserahkan dengan melewati lingkaran cahaya di depan rumah. Waktu baru berjalan saat pemain mulai mengayuh.
- Batas waktu dihitung dari rute terpendek, sehingga tiap undian kira-kira sama sulitnya. Tujuan kedua: masih sisa 15 detik.
- Tenaga sprint sama dengan balapan. "Ulangi" memakai alamat yang sama, "Alamat baru" mengundi lagi. Sisa waktu terbanyak disimpan di perangkat.
- Enter di Menara Pos memulai antaran sekaligus pertunjukan suratnya.

### 4.3 Alur Data
- Teka-teki di menara Skills: putar potongan jalur supaya data mengalir dari Browser ke Front-End, API, lalu Database. Tiga tingkat, makin rumit.
- Dimainkan di panel yang bisa dipakai dengan mouse, sentuhan, dan keyboard. Lantai menara menyala saat bagiannya tersambung.

Rincian yang dipakai (keputusan perancang, boleh dikoreksi):
- Papan diundi: 6×5, 6×6, lalu 7×7; sejak tingkat 2 jalurnya juga bersilangan. Semua tingkat langsung terbuka dan selalu bisa diselesaikan.
- Data yang sampai di bagian yang salah urutan berhenti di sana. Tidak ada batas waktu, tetapi jumlah putaran dibatasi: yang diperlukan jalur hampir paling hemat ditambah sekitar 30%, 20%, dan 12%. Bila habis, papan yang sama bisa diulang. (Miftahul minta lebih menantang, 2026-12-23.)
- Enter di dekat menara membuka teka-teki; sepeda menghadap menara dan diam selama panel terbuka. Menyelesaikan satu tingkat memulai pertunjukan menara.
- Lentera dari Alur Data menyala setelah ketiga tingkat selesai.

### 4.4 Enam lentera
- Lentera di Mesin Utama (paviliun di danau) menyala dari pencapaian: tiga dari juara 1 di tiap level balapan, dua dari Kurir Pos (berhasil, dan berhasil dengan sisa waktu banyak), satu dari Alur Data.
- Setelah enam, pulau merayakannya sekitar delapan detik, tanpa dialog yang menghalangi: lentera terbang naik dari danau dan semua mesin memulai pertunjukannya. Bila teka-teki masih terbuka, perayaan menunggu sampai ditutup. Enter di jembatan memutarnya lagi.
- Di tengah jembatan tampil daftar enam lentera dan cara menyalakannya; peta kecil menunjukkan yang sudah menyala.
- Rekor dan lentera disimpan di `localStorage`; bila tidak tersedia, cukup di memori.

## 5. Model dari 3D Builds

| Sumber | Benda |
|---|---|
| 3D Builds | Sepeda, kereta barang, lampu jalan, gerbang, kincir air, mesin utama, roda gigi, mesin tiap area, robot |
| Kode | Medan, jalan, air, jembatan, bangunan latar, tanaman, papan informasi, pengendara, cahaya, partikel |

Robot masuk 3D Builds karena bagiannya kaku; geraknya tetap lewat kode. [usulan]

**Alur:** desain di 3D Builds → ekspor → konversi ke GLB → penyederhanaan dan kompresi → `public/models/`.
- 3D Builds mengekspor STL, 3MF, dan STEP. GLB tidak disebut di dokumentasinya, jadi konversi memakai skrip di repo yang bisa dijalankan ulang.
- Bagian yang bergerak (roda, engkol, gigi) harus tetap terpisah, bernama, dan punya titik putar yang benar.
- Warna dan bahan diberikan di website, bukan mengandalkan hasil ekspor.
- File sumber desain disimpan di repo supaya model bisa diubah lagi. Artifact 3D Builds dibuat privat.
- Pemakaian 3D Builds memotong kuota paket Miftahul, jadi model dibuat bertahap, bukan sekaligus.

**Bila alur ini gagal di tahap 1** (terlalu berat, rusak, atau hasilnya kurang bagus), bentuk benda dibuat lewat kode dengan gaya yang sama. Rancangan lainnya tidak berubah.

## 6. Batasan teknis

- Tetap memakai Next.js, React Three Fiber, drei, dan three yang sudah ada.
- Logika dunia tetap TypeScript murni di `src/world/`, tanpa React dan three, dan dites di Node.
- Anggaran [usulan]: total model ≤ 3 MB terkompresi; ≤ 390 ribu segitiga (termasuk tiga lawan) dan ≤ 195 draw call di tier tinggi (diukur 2026-12-23: 182 di titik terpadat, sampai 7 lagi saat mengantar); ≤ 210 ribu segitiga di tier rendah (dinaikkan 2026-12-23 untuk gaya senja, setelah diukur).
- Bayangan dinamis hanya di tier tinggi. Tier rendah memakai bayangan sederhana di bawah benda.
- Penurunan tier otomatis, layar gagal WebGL, dan layar context hilang dipertahankan. Model yang gagal dimuat tidak boleh menghentikan dunia: pakai bentuk pengganti sederhana.

**Bagian kode yang terdampak**

| Bagian | Perubahan |
|---|---|
| `city.ts`, `graph.ts` | Diganti jaringan jalan berbentuk kurva dengan ketinggian |
| `traffic.ts`, `pedestrians.ts` | Mengikuti kurva, bukan sisi blok |
| `bike.ts`, `collision.ts`, `CameraRig.tsx` | Ditambah ketinggian, kemiringan, dan batas danau/pulau |
| `gates.ts`, `billboards.ts` | Posisi, arah, ketinggian, dan warna baru |
| `minimap.ts`, `Minimap.tsx` | Menggambar kurva, danau, roda gigi, dan ring |
| `store.ts`, `runtime.ts`, HUD | Ditambah status roda gigi dan balapan |
| `components/world/*` | Tampilan dibuat ulang |
| `ui.ts` | Teks EN dan ID untuk area, mini game, dan layar pembuka |
| `/ringkas` | Tata letak gelap tetap; warna aksen mengikuti warna gerbang baru |

Gambar pembuka `public/world/intro-bg.jpg` dan skrip screenshot dibuat ulang untuk dunia baru.

## 7. Aksesibilitas
- Semua informasi tetap tersedia di `/ringkas`, dan tautannya ada di layar pembuka serta HUD.
- Reduced-motion: mesin dan perayaan tidak bergerak berlebihan, tanpa getaran kamera. Kedua mini game tetap bisa diselesaikan.
- Pengambilan gigi, ring, dan hasil balapan diumumkan ke pembaca layar tanpa berulang-ulang. Status tidak hanya dibedakan lewat warna.
- Kontras teks HUD ≥ 4,5:1, termasuk di atas latar yang kini terang.

## 8. Pengujian
- **Unit:**
  - Jaringan jalan tersambung tanpa jalan buntu, dan kemiringannya ≤ 10%.
  - Ketinggian kontinu di sepanjang jalan dan sambungan.
  - Sepeda sanggup menanjak di semua jalan dan tidak bisa masuk danau atau keluar pulau.
  - Kereta tidak macet permanen.
  - Tiap gigi hanya dihitung sekali; mesin hidup tepat pada gigi keenam.
  - Balapan: urutan ring, berhenti, keluar lintasan, dan rekor hanya berubah bila lebih cepat.
- **Komponen:** HUD mini game, dialog selesai, serta kelengkapan teks EN/ID.
- **E2E:** layar pembuka dirender server, dunia berjalan, gerbang membuka kartu berulang kali, satu gigi bisa diambil, balapan bisa dimulai dan dihentikan, dan kontrol sentuh tampil tanpa scroll horizontal.
- **Visual:** screenshot tiap area di desktop dan HP, serta pengukuran fps di kedua tier.

## 9. Tahapan

1. **Contoh kecil:** sepeda dari 3D Builds, area Gerbang Utama, dan sepotong jalan menanjak. Miftahul menilai gaya dan kelancarannya **sebelum tahap berikutnya dimulai**.
2. Peta berkelok, ketinggian, kamera, dan minimap.
3. Enam area, mesinnya, dan papan informasi.
4. Kereta barang dan robot.
5. Mini game.
6. Layar pembuka, warna versi ringkas, aksesibilitas, dan pengujian akhir.

Pekerjaan dilakukan di branch terpisah. `main` langsung tayang ke produksi, jadi tidak ada push atau merge tanpa izin Miftahul.

## 10. Diserahkan kepada pembangun
- Koordinat pasti jalan, area, gigi, ring, dan papan.
- Cara menghitung ketinggian medan dan format data kurva.
- Alat konversi serta kompresi model.
- Detail bentuk tiap mesin, selama cocok dengan gaya di 3.1.
- Nada audio baru (sintetis, tanpa file, mengikuti tombol mute yang ada).
