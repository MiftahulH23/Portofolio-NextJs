# Pulau jadi kampung — "Kampung Bengkel"

- **Tanggal:** 2026-12-23
- **Status:** Draf, menunggu persetujuan Miftahul
- **Melanjutkan:** `2026-12-22-bengkel-mesin-design.md`. Semua yang tidak disebut di sini tetap berlaku.

Tanda **[usulan]** berarti keputusan perancang yang belum dibahas satu per satu dan boleh dikoreksi.

## 1. Tujuan

Pulau yang sekarang berisi mesin menjadi kampung yang hidup: ada warga, masjid, warung, sawah, kebun sawit, dan kendaraan. Pengunjung bisa turun dari sepeda, berjalan kaki sebagai Miftahul, dan mengobrol singkat dengan warga yang bercerita tentang dirinya.

**Alasan yang diasumsikan:** pulau yang ramai lebih berkesan, dan cerita lewat warga lebih mudah diingat daripada papan dan kartu.

**Kriteria sukses**
- Orang yang mengenal Miftahul langsung mengenali karakternya.
- Dalam menit pertama pengunjung melihat warga dan keramaian.
- Setiap warga yang bisa diajak bicara menyampaikan satu hal nyata dari portofolio.
- Batas performa lama tetap dipenuhi (bagian 7).

**Bukan tujuan:** dialog bercabang, misi baru, masuk ke bangunan, mengendarai motor atau mobil, siklus siang-malam, permainan baru.

**Yang harus dihindari**
- Informasi portofolio hanya bisa didapat dengan mengobrol.
- Pujian atau testimoni karangan.
- Warga atau kendaraan yang menghalangi balapan dan antaran.
- Gaya kartun kekanak-kanakan.

## 2. Pendekatan yang dipertimbangkan

**Seberapa jauh pulau berubah**

| Pilihan | Pertimbangan |
|---|---|
| A. Kampung penuh, mesin ikut diganti | Paling menyatu, tetapi banyak hasil kerja dibuang |
| **B. Kampung dengan bengkel (dipilih)** | Mesin, permainan, dan lentera tetap; hiasan industri diganti isi kampung |
| C. Hanya menambah | Paling sedikit berubah, tetapi warganya harus sedikit supaya tidak berat |

**Cara membuat orang**

| Pilihan | Pertimbangan |
|---|---|
| Semua lewat 3D Builds | Detail kaya, tetapi boros kuota dan berat untuk 15–20 warga |
| Semua lewat kode | Paling ringan, tetapi kemiripan dan detail baju terbatas |
| **Gabungan (dipilih)** | Karakter utama dari 3D Builds; warga memakai satu tubuh ringan dari kode |

## 3. Peta

```
                    UTARA (dataran tinggi)
                 [3 Jalur Perakitan]
              ╭────────────────────╮   KEBUN SAWIT
              │                    │   di lereng
 [2 Skills]───┤                    ├───[4 Proyek]
              │       DANAU        │
 PUSAT        │     (paviliun      │
 KAMPUNG ─────┼──────jembatan)─────┼── POS RONDA
 masjid,warung│                    │   + warung kopi
 [1 Gerbang]──┤                    ├───[6 Menara Pos]
    MULAI     │                    │
              ╰──[5 Pendidikan]────╯
                 SAWAH, tanah datar
                      SELATAN
```

- **Pusat kampung**, persimpangan barat jembatan: masjid di sisi danau, warung makan, gerobak es teh, motor parkir, bangku, warga, dan polisi di persimpangan.
- **Masjid**: kubah dan menara terlihat dari jembatan, lampunya hangat, ada halaman dan tempat wudu. Tanpa suara azan. Tidak ada permainan di halamannya. [usulan]
- **Sawah**, sisi luar jalan di selatan: petak berair yang memantulkan langit, pematang, gubuk, orang-orangan sawah, petani.
- **Kebun sawit**, lereng timur laut di antara area 3 dan 4: pohon berbaris, tumpukan buah, pekerja, dan truk kecil yang parkir.
- **Pos ronda dan warung kopi**, persimpangan timur jembatan.
- **Rumah** tetap 21 karena menjadi alamat Kurir Pos. Sebagian menjadi rumah panggung kayu dengan teras, jemuran, dan ayam.
- **Trotoar** selebar sekitar 1,8 unit hanya di pusat kampung dan dekat enam area. Di tempat lain warga memakai tepi jalan. Gapura, lampu, dan robot tidak boleh saling menghalangi dengan trotoar.

**Dihapus:** pabrik, derek, tumpukan pipa, dan sebagian pohon acak.
**Tetap:** enam mesin, kincir air dan kincir angin, permainan, lentera, papan informasi, robot kurir, suasana senja, dan kereta barang. Muatan kereta menjadi buah sawit dan karung padi.

Keramaian dikumpulkan di beberapa titik, bukan disebar rata, supaya terasa ramai tanpa menggambar semua orang sekaligus.

## 4. Karakter utama

### 4.1 Penampilan
Mengikuti foto yang diberikan Miftahul, dengan gaya 3D dan proporsi orang dewasa:
- Rambut hitam pendek, atasnya tebal dan disisir ke samping, sisinya lebih tipis.
- Wajah agak bulat, rahang lembut, alis tebal, telinga sedikit menonjol, tanpa janggut dan kacamata.
- Kulit sawo matang terang.
- Pakaian santai: kaos krem polos, jeans gelap, sneakers putih, jam tangan. Ransel tetap. Helm hanya saat bersepeda.

Foto hanya acuan: tidak di-commit, tidak dipasang di situs, dan tidak diunggah ke 3D Builds.

### 4.2 Pembuatan
Bagian tubuh dibuat terpisah (kepala, rambut, badan, lengan atas dan bawah, tangan, paha, betis, sepatu, helm, ransel) dengan sendi yang ditutupi pakaian, supaya bisa berjalan, berlari, dan mengayuh lewat kode. Kepala tetap punya jumlah segitiga yang cukup untuk dilihat dekat; versi ringan memakai bentuk yang disederhanakan.

Percobaannya dinilai dulu dari depan, samping, dan saat berjalan. Bila kepala kurang mirip atau badannya kaku, bagian itu dibentuk lewat kode.

### 4.3 Turun dan jalan kaki
- Pengunjung mulai di atas sepeda.
- **F** (di HP satu tombol) untuk turun dan naik. Turun hanya bisa bila sepeda hampir berhenti; bila masih melaju, tombol itu mengerem dulu. [usulan]
- Sepeda diparkir dengan standar di tempat turun. Bila jaraknya jauh, F memunculkan sepeda di samping karakter, di tempat yang kosong.
- Di darat berjalan sekitar 2,2 unit/detik dan berlari 5 dengan Shift. Tidak memakai tenaga sprint. [usulan]
- W atau panah atas berjalan maju, A/D memutar badan, S mundur; di HP memakai tombol yang sama dengan bersepeda. [usulan]
- Tanah, air, pagar, bangunan, dan gerbang membatasi pejalan seperti membatasi sepeda. Pejalan boleh memakai trotoar dan pematang. Tidak bisa terjebak.
- Kamera lebih dekat dan lebih rendah; geseran kamera tetap bisa sampai melihat wajah dari depan.
- Kartu area, bel mesin, dan peta kecil tetap bekerja saat berjalan. Memulai balapan atau antaran membuat karakter naik sepeda di garis mulai.
- Spasi saat berjalan membuat karakter melambai; warga di sekitar menoleh. [usulan]

## 5. Warga

Sekitar 15–20 warga: berjalan di trotoar, duduk di warung dan teras, bekerja di sawah dan kebun. Satu tubuh ringan dengan variasi tinggi, warna kulit, dan pakaian: kaos, kemeja, sarung dan peci, kerudung, caping, dan seragam. Yang jauh disederhanakan, lalu tidak digambar.

Warga tidak berjalan di badan jalan, kecuali menyeberang di pusat kampung saat tidak ada permainan. Mereka berhenti bila pengunjung menghalangi, dan menoleh atau melambai saat bel dibunyikan.

### 5.1 Mengobrol
- Sembilan warga punya ikon kecil di atas kepala dan titik di peta kecil. Dalam jarak dekat muncul petunjuk "Enter: ngobrol"; di HP berupa tombol.
- Enter dipakai karena sama dengan memulai permainan. Warga tidak ditempatkan di jangkauan tempat mulai permainan, jadi Enter selalu punya satu arti.
- Bisa dari sepeda yang berhenti maupun berjalan kaki.
- Balon obrolan berisi nama atau peran dan 1–3 kalimat, satu per satu. Enter melanjutkan; Escape, tombol tutup, atau menjauh menutup. Warga menghadap pengunjung.
- Bila relevan ada satu tombol: membuka kartu area terkait atau halaman proyek.
- Tidak tersedia selama balapan dan antaran.
- Tersedia dalam bahasa Indonesia dan Inggris, disimpan bersama teks lain di `src/content`.

### 5.2 Siapa bercerita apa

| Warga | Tempat | Isi | Tombol |
|---|---|---|---|
| Penjual es teh | Pusat kampung | Sistem rantai pasok Es Teh Indonesia: permintaan stok, persediaan, distribusi | Proyek |
| Petugas kebersihan | Pusat kampung | Sistem lembaga pengelola sampah: data warga, iuran, catatan angkut | Proyek |
| Polisi | Persimpangan barat | Menunjukkan arah ke proyek: lewat jembatan, lalu belok kiri | – |
| Bapak di masjid | Halaman masjid | Menyapa dan memberi tahu cara menyalakan enam lentera | – |
| Mahasiswa | Dekat area 5 | Pernah menjadi asisten lab; membuat SIPRESMA | Proyek |
| Pegawai bank | Dekat area 3 | Magang di BRK Syariah; sistem absensi peserta pelatihan dari nol | Pengalaman |
| Petani padi | Sawah | Cara kerja: pahami kebutuhan, rancang, baru bangun | – |
| Pekerja sawit | Kebun sawit | Berasal dari Riau; pekerjaan sekarang | Pengalaman |
| Bapak di pos ronda | Persimpangan timur | Arah ke Menara Pos untuk menghubungi | Kontak |

Isi hanya dari `src/content`. Proyek kuliah tidak digambarkan sebagai sistem yang dipakai perusahaannya. Bila isi portofolio berubah, tes memastikan proyek dan pengalaman yang disebut masih ada.

## 6. Kendaraan dan polisi

- Beberapa motor dan mobil, ditambah motor yang parkir. Jumlah awal tiga motor dan dua mobil yang bergerak. [usulan]
- Berbagi lajur kiri dan searah dengan kereta barang, menjaga jarak, dan tidak pernah bertumpuk. [usulan]
- Berhenti bila pengunjung menghalangi, membunyikan klakson pelan sekali, lalu memutarinya, seperti kereta sekarang. Tidak pernah menabrak atau mendorong.
- Saat balapan atau antaran dimulai semuanya menepi, bersama kereta.
- Pengendara motor memakai helm.
- Satu polisi lalu lintas dengan rompi dan peluit, mengatur jalan dengan gerakan tangan. **Tanpa senjata apa pun**, termasuk sarung atau replikanya.

## 7. Batasan teknis

- Model 3D Builds: karakter utama, motor, mobil, truk sawit, masjid, warung, gerobak es teh, rumah panggung, pos ronda. Kode: warga, sawah, pohon sawit, trotoar, ayam, jemuran.
- Total model tetap ≤ 3 MB (sekarang sekitar 0,85 MB).
- Batas lama tetap: versi penuh ≤ 390 ribu segitiga dan ≤ 195 panggilan gambar, versi ringan ≤ 210 ribu. Versi penuh sudah sampai batas, jadi hiasan industri dan pohon dihapus sebelum isi kampung ditambah, dan tiap tahap diukur di titik terpadat.
- Versi ringan memakai lebih sedikit warga latar dan kendaraan, tetapi kesembilan warga yang bercerita selalu ada.
- Kecepatan diukur di RTX 3050. HP asli dicoba Miftahul.
- Logika warga, kendaraan, dan jalan kaki tetap TypeScript murni di `src/world/workshop/` dan dites tanpa browser.
- Model yang gagal dimuat diganti bentuk sederhana; pulau tidak boleh berhenti.

## 8. Aksesibilitas

- Semua isi obrolan sudah ada di kartu dan `/ringkas`.
- Balon obrolan bisa dipakai dengan keyboard dan sentuhan, dibacakan pembaca layar, dan kontrasnya ≥ 4,5:1.
- Dengan reduced-motion, lambaian dan gerak warga latar dikurangi.

## 9. Pengujian

- **Unit:** turun dan naik di semua tempat (tepi air, jembatan, dekat gerbang) tanpa terjebak; pejalan tidak masuk air atau bangunan; kendaraan dan kereta tidak bertumpuk atau macet permanen; warga tidak berada di jalur balapan dan antaran; Enter tidak pernah punya dua arti di satu tempat; ke-21 alamat kurir tetap terjangkau; teks lengkap dalam dua bahasa.
- **E2E:** turun, berjalan, mengobrol, membuka kartu dari obrolan, naik lagi, lalu memulai balapan; tombol sentuh di layar HP.
- **Visual:** foto tiap titik ramai di desktop dan layar HP, serta pengukuran segitiga, panggilan gambar, dan fps.

## 10. Tahapan

Tiap tahap punya rencana sendiri, dinilai Miftahul, baru lanjut.

1. **Karakter utama**, turun dari sepeda, dan jalan kaki.
2. **Pusat kampung:** hiasan industri dihapus; masjid, warung, rumah panggung, trotoar, dan warga pertama.
3. **Obrolan warga**, untuk warga yang tempatnya sudah ada; sisanya menyusul bersama tempatnya.
4. **Sawah, kebun sawit, dan pos ronda.** Muatan kereta diganti.
5. **Motor, mobil, dan polisi.**
6. **Pemeriksaan akhir** seluruh pulau dan kelancarannya, gambar pembuka `island.jpg` dibuat ulang.
