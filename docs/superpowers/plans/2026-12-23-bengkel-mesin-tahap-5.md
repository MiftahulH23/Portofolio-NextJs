# Bengkel Mesin — Tahap 5 (Mini Game) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Kelima mesin di `/bengkel` bisa dimainkan, dan pulau punya dua permainan besar: menghidupkan Mesin Utama dan Balap Uji Coba.

**Architecture:** Aturan tiap permainan adalah TypeScript murni di `src/world/workshop/games/` dengan satu bentuk yang sama (`Game`). Satu "wasit" di `RideRef` menjalankan paling banyak satu permainan; bel memulai permainan dan menjadi tombol aksinya. Mesin 3D hanya membaca keadaan permainan. Panel HUD menampilkan tujuan, kemajuan, dan waktu.

**Tech Stack:** Sama dengan tahap 1 sampai 3. Tidak ada dependency baru.

**Spec:** `docs/superpowers/specs/2026-12-22-bengkel-mesin-design.md` (bagian 4, 7, 8, dan 9 butir 5)

**Urutan:** tahap 5 didahulukan dari tahap 4 (kereta dan robot). Bagian A dinilai Miftahul sebelum bagian B dimulai.

## Perubahan terhadap spec (perlu persetujuan)

1. **Permainan di lima mesin** belum ada di spec. Ditambahkan sebagai bagian 4.3.
2. **Enam roda gigi diganti enam lentera kuningan**, dan Mesin Utama menjadi paviliun lentera di danau, bukan mesin raksasa bergigi. Alasannya: Miftahul meminta gaya elegan dengan motif Melayu, bukan gigi.
3. **Kurir Surat** semula "boleh menyusul"; sekarang menjadi permainan di Menara Pos.
4. Bel di dekat mesin memulai permainan. Pertunjukan tahap 3 menjadi perayaan saat permainan selesai.

## Permainan

| Tempat | Cara main | Selesai bila |
|---|---|---|
| Menara Lentera (Skills) | Cahaya berlari mengelilingi papan nama. Bunyikan bel saat cahaya berada di papan emas | Semua tingkat menyala, satu per kelompok keahlian |
| Jalur Perakitan (Experience) | Bunyikan bel saat kotak tepat di bawah alat tekan | Satu tingkat kotak terpasang di tiap pos |
| Mesin Proyek (Projects) | Sampah berwarna jatuh, tong di bawahnya bergantian. Bunyikan bel saat warnanya cocok | 6 sampah terpilah |
| Meja Gambar (Education) | Bersepeda melewati titik bercahaya di halaman, berurutan. Tiap titik menambah garis di blueprint | 8 titik dilewati |
| Menara Pos (Contact) | Ambil surat dari 3 kotak surat di sekitar area, lalu bawa ke menara | 3 surat sampai |
| Seluruh pulau | Kumpulkan 6 lentera, satu di dekat tiap area | Mesin Utama hidup |
| Lapangan dekat Projects | Lewati 10 ring berurutan | Ring terakhir dilewati |

Aturan bersama: tidak ada kalah. Salah waktu hanya membuat putaran berikutnya datang lagi. Yang dicatat adalah waktu dan rekor pribadi.

## Global Constraints

- Kerja di branch `feat/bengkel-mesin`. Tidak ada push atau merge tanpa izin Miftahul.
- `/`, `/ringkas`, dan seluruh perilaku Kota Neon tidak berubah. `store.ts`, `runtime.ts`, dan `src/components/hud/` tidak diubah.
- `src/world/workshop/` tidak mengimpor React atau three.
- Informasi portofolio tidak pernah terkunci. Tidak ada tombol gerak baru dan tidak ada game over.
- Kartu area tetap terbuka saat garisnya dilewati, kecuali selama permainan berjalan.
- Jumlah tingkat, pos, dan mesin mengikuti `src/content`. Tidak ada fakta yang dikarang.
- Model baru dibuat di 3D Builds, privat, tanpa data pribadi, tiap file ≤ 220 KB, total ≤ 3 MB. Ornamen Melayu tipis, tanpa gaya penuh gigi.
- ≤ 300 ribu segitiga dan ≤ 150 draw call di tier tinggi; ≤ 120 ribu segitiga di tier rendah (titik 94,84 yang sekarang 127 ribu tidak boleh naik). Laptop ≥ 55 fps.
- Model yang gagal dimuat diganti bentuk sederhana, dan permainannya tetap bisa diselesaikan.
- Reduced-motion: semua permainan bisa diselesaikan; cahaya dan tong berpindah per langkah, perayaan berupa cahaya diam.
- Teks EN dan ID. Kontras ≥ 4,5:1. Status tidak hanya dibedakan lewat warna.
- Rekor di `localStorage` dengan kunci `bengkel:records`; bila tidak tersedia, di memori.
- Pesan commit diakhiri baris `Co-Authored-By` yang berlaku di sesi.

## Review Focus

1. Bel ditekan berkali-kali atau ditahan: satu tekanan dihitung satu kali, dan tekanan pertama yang memulai permainan tidak ikut dihitung sebagai aksi (Task 1, 3).
2. Pengendara pergi di tengah permainan, membuka kartu, atau pindah tab: permainan berhenti dengan rapi dan waktu tidak berjalan saat tab tersembunyi (Task 1, 2).
3. HP: tombol, sepeda, panel permainan, dan mesin terlihat bersamaan, juga saat layar miring (Task 2).
4. Isi portofolio berubah (satu pekerjaan, lima proyek, satu kelompok keahlian): permainan tetap bisa diselesaikan (Task 3).
5. Titik, kotak surat, lentera, atau ring berada di dalam benda padat atau di air (Task 4, 5, 8, 10).

## File Structure

| File | Tanggung jawab |
|---|---|
| `src/world/workshop/games/game.ts` | Bentuk `Game`, wasit, jarak berhenti |
| `src/world/workshop/games/timing.ts` | Tiga permainan bel: lentera, perakitan, pilah sampah |
| `src/world/workshop/games/trail.ts` | Permainan yang dilewati: titik gambar, surat, ring |
| `src/world/workshop/games/records.ts` | Rekor pribadi |
| `src/world/workshop/lanterns.ts` | Letak enam lentera dan pengambilannya |
| `src/world/workshop/course.ts` | Lintasan balap |
| `src/components/workshop/GamePanel.tsx` | Panel tujuan, kemajuan, waktu, hasil |
| `src/components/workshop/Markers.tsx` | Titik, kotak surat, ring, dan panah penunjuk |
| `src/components/workshop/machines/MainMachine.tsx`, `Lanterns.tsx` | Mesin Utama dan lentera |
| `src/components/workshop/WorkshopFinish.tsx` | Dialog penjelajahan selesai |

---

# Bagian A — Mesin yang bisa dimainkan

### Task 1: Wasit permainan dan rekor

**Files:** Create `games/game.ts`, `games/records.ts` dan test-nya. Modify `ride-ref.ts`.

**Interfaces (produces):**

```ts
export type GameKey = "lanterns" | "assembly" | "sorting" | "drawing" | "letters" | "race";
export interface Tick { x: number; z: number; pressed: boolean; dt: number }
export interface Game<S = unknown> {
  key: GameKey; total: number; home: { x: number; z: number }; reach: number;
  start(): S; step(state: S, tick: Tick): S; done(state: S): number; // selesai bila done === total
}
export interface Play { game: Game; state: unknown; seconds: number; hit: number; miss: number }
export type Referee = { play: Play | null; result: { key: GameKey; seconds: number; best: number; record: boolean } | null };
export function begin(ref: Referee, game: Game): Referee;
export function advanceGame(ref: Referee, tick: Tick, records: Records): Referee;
export function stop(ref: Referee): Referee;
export interface Records { best(key: GameKey): number | null; save(key: GameKey, seconds: number): boolean } // true bila rekor baru
```

`hit` dan `miss` bernilai 1 saat terjadi lalu turun ke 0 dalam 0,6 detik; mesin memakainya untuk kilau.

- [ ] Tulis test dengan satu permainan palsu bertotal 2: tekanan yang memulai tidak dihitung; `done` naik satu per aksi; selesai menghasilkan `result` dan `play` menjadi `null`; berada lebih jauh dari `reach` menghentikan tanpa hasil; `dt` di atas `BIKE.maxDt` dipotong sehingga tab tersembunyi tidak menambah waktu; `begin` saat ada permainan lain menggantinya.
- [ ] Tulis test rekor: rekor hanya berubah bila lebih cepat; `localStorage` yang melempar error memakai memori; isi rusak dianggap kosong.
- [ ] Jalankan `npx vitest run src/world/workshop/games`. Expected: FAIL karena modul belum ada.
- [ ] Implementasikan, lalu hubungkan: `RideRef` mendapat `referee`, `pressed`, `records`; `advance` memanggil `advanceGame`; `ring(ride)` memulai permainan mesin terdekat, atau mengisi `pressed` bila sedang bermain. Selama bermain, `workshopStore.enterGate` tetap mencatat kunjungan, tetapi kartunya ditutup lagi.
- [ ] Jalankan test yang sama. Expected: PASS. Commit `feat(workshop): referee and personal bests for the mini games`.

### Task 2: Panel permainan dan kamera

**Files:** Create `GamePanel.tsx` + test. Modify `WorkshopHud.tsx`, `FollowCamera.tsx`, `WorkshopCanvas.tsx`, `src/content/ui.ts`, `src/components/world/audio.ts` (hanya menambah nada `right` dan `wrong`).

**Interfaces:** Consumes `Referee`. Produces teks `ui.world.workshop.games[key] = { title, goal, goalTouch }`, `play`, `playTouch`, `stop`, `again`, `time`, `best`, `record`, `progress`.

- [ ] Test: petunjuk di dekat mesin berbunyi "Press Space to play: {title}" / "Tekan Spasi untuk main: {title}"; panel menampilkan tujuan, `n/total`, dan waktu; tombol "Stop"/"Berhenti" menghentikan; hasil menampilkan waktu dan rekor lalu hilang setelah 6 detik atau saat permainan baru dimulai; kemajuan diumumkan lewat satu `role="status"` tanpa detik yang terus berubah; semua kunci EN ada di ID.
- [ ] Test: Esc menutup kartu lebih dulu; bila tidak ada kartu, Esc menghentikan permainan.
- [ ] Jalankan; Expected: FAIL. Implementasikan panel di posisi petunjuk bel yang sekarang.
- [ ] Kamera: pada permainan bel, saat laju di bawah 2, pandangan bergeser halus sehingga mesin dan sepeda sama-sama terlihat. Geseran pengunjung tetap menang.
- [ ] Jalankan test; Expected: PASS. Foto 1280×720, 390×844, 844×390. Commit `feat(workshop): game panel and a view of the machine while playing`.

### Task 3: Tiga permainan bel

**Files:** Create `games/timing.ts` + test. Modify `LanternTower.tsx`, `AssemblyLine.tsx`, `ProjectMachines.tsx`.

**Interfaces (produces):**

```ts
export function lanternGame(groups: readonly SkillGroup[]): Game<{ lit: number; at: number }>;      // at: posisi cahaya, dalam papan
export function assemblyGame(jobs: readonly Experience[]): Game<{ fitted: number; box: number }>;   // box: 0..1 sepanjang jalur
export function sortingGame(): Game<{ sorted: number; bin: 0 | 1 | 2; waste: 0 | 1 | 2; clock: number }>;
```

Angka: cahaya 3 papan per detik, tepat bila jaraknya ≤ 0,45 papan dari papan emas; kotak dianggap pas bila ≤ 0,5 unit dari alat tekan; tong berganti tiap 0,9 detik.

- [ ] Test tiap permainan: pemain sempurna menyelesaikan dalam 10 sampai 40 detik; menekan terus tiap 0,1 detik tidak lebih cepat daripada pemain sempurna (setelah meleset, 0,8 detik tidak menerima tekanan); meleset tidak mengurangi kemajuan; berhasil dengan 1, 4, dan 8 kelompok, serta 1, 3, dan 10 pekerjaan.
- [ ] Jalankan; Expected: FAIL. Implementasikan; Expected: PASS.
- [ ] Gambarkan pada mesin: cahaya berlari dan tingkat yang tetap menyala; kotak yang berhenti di pos dan alat tekan yang turun; sampah berwarna **dan berbentuk berbeda** (bola, kubus, kerucut) dengan bentuk yang sama di tongnya. Selesai memutar pertunjukan tahap 3 (`ride.show`).
- [ ] Projects memakai mesin pilah sampah bila proyek `lps` ada; bila tidak, mesin pertama.
- [ ] Foto tiap permainan di tengah dan saat selesai. Commit `feat(workshop): play the tower, the assembly line and the sorter with the bell`.

### Task 4: Menggambar dengan sepeda

**Files:** Create `games/trail.ts` + test, `Markers.tsx`. Modify `DraftingTable.tsx`.

**Interfaces (produces):**

```ts
export interface Stop { x: number; z: number; r: number }
export function trailGame(key: GameKey, stops: readonly Stop[], home: { x: number; z: number }, reach: number): Game<{ next: number }>;
export function drawingStops(layout: Layout): Stop[]; // 8 titik, r 1.8
```

- [ ] Test: titik harus berurutan; melewati titik yang salah tidak berpengaruh; dalam satu langkah pada laju tertinggi titik tidak terlewat; kedelapan titik berada di tanah kering, ≥ 1,2 unit dari benda padat, dan sepeda bisa mencapai semuanya (uji yang sama dengan tahap 2).
- [ ] Jalankan; Expected: FAIL. Implementasikan; Expected: PASS.
- [ ] Titik berikutnya menyala dan bernomor, panah di dekat sepeda menunjuk ke sana, dan blueprint bertambah seperdelapan gambar tiap titik.
- [ ] Foto. Commit `feat(workshop): draw the blueprint by riding`.

### Task 5: Kurir surat

**Files:** Modify `games/trail.ts` + test, `Markers.tsx`, `PostTower.tsx`, `layout.ts`. Model baru `letterbox` di 3D Builds.

**Interfaces (produces):** `letterBoxes(net: RoadNet): Stop[]` (3 kotak, 25 sampai 55 unit dari menara, di sisi jalan), `letterGame(layout: Layout): Game<{ carrying: boolean; delivered: number }>`.

- [ ] Test: surat diambil satu per satu lalu diantar; kotak yang sudah kosong tidak memberi surat lagi; jarak main 70 unit; kotak tidak menghalangi jalan, papan, atau jalan keluar.
- [ ] Jalankan; Expected: FAIL. Implementasikan; Expected: PASS.
- [ ] Surat terlihat di keranjang sepeda saat dibawa, lalu meluncur di tabung menara saat sampai.
- [ ] Foto. Commit `feat(workshop): letter round for the post tower`.

### Task 6: Pemeriksaan bagian A

- [ ] E2E di `e2e/workshop.spec.ts`: "the bell starts a game and Escape stops it", "riding over the dots finishes the drawing", "a game can be played on a phone".
- [ ] Ukur segitiga, draw call, dan fps di RTX 3050 dan Intel UHD; `npm run lint`, seluruh unit test, build, seluruh e2e.
- [ ] Commit `test(workshop): e2e for the machine games`. **Berhenti: Miftahul mencoba kelima permainan.**

# Bagian B — Permainan pulau

### Task 7: Mesin Utama dan lentera (3D Builds)

- [ ] Rancang `main-machine` (paviliun lentera di danau: atap bertingkat, enam gantungan lentera, piringan yang berputar, ukiran pucuk rebung) dan `brass-lantern`. Tampilkan ke Miftahul sebagai artifact privat sebelum dipasang.
- [ ] Ekspor lewat `npm run -s models <name>`, tambah kontrak di `scripts/models/assets.test.ts`. Expected: PASS, tiap file ≤ 220 KB. Commit `feat(workshop): main machine and brass lantern models`.

### Task 8: Mengumpulkan enam lentera

**Files:** Create `lanterns.ts` + test, `Lanterns.tsx`, `machines/MainMachine.tsx`. Modify `ride-ref.ts`, `WorkshopHud.tsx`, `WorkshopMinimap.tsx`, `layout.ts`.

**Interfaces (produces):** `LANTERNS: readonly { area: AreaKey; x: number; z: number }[]`, `collect(have: ReadonlySet<AreaKey>, x: number, z: number): AreaKey | null`, `lanternStore` (`getState`, `subscribe`, `add`, `reset`) yang bertahan selama tab terbuka.

- [ ] Test: tiap lentera 6 sampai 14 unit dari tepi jalan, di tanah kering, bisa dicapai, dan terlihat dari jalan; hanya dihitung sekali; mesin hidup tepat pada lentera keenam; minimap menampilkan lentera yang belum diambil hanya setelah areanya dikunjungi.
- [ ] Jalankan; Expected: FAIL. Implementasikan; Expected: PASS.
- [ ] HUD `n/6` dengan ikon lentera; lentera yang diambil muncul di gantungan Mesin Utama; pada yang keenam, perayaan 5 detik tanpa dialog. Commit `feat(workshop): six lanterns wake the main machine`.

### Task 9: Dialog penjelajahan selesai

**Files:** Create `WorkshopFinish.tsx` + test. Modify `WorkshopCanvas.tsx`, `ui.ts`.

- [ ] Test: muncul setelah enam area dikunjungi dan tidak saat permainan berjalan (menunggu selesai); menampilkan jumlah lentera dan rekor; "Lanjut bersepeda" menutup dan mengembalikan fokus; "Ulangi dari awal" mengosongkan kunjungan dan lentera, tetapi tidak menghapus rekor; sepeda diam selama dialog terbuka.
- [ ] Jalankan; Expected: FAIL. Implementasikan; Expected: PASS. Commit `feat(workshop): summary after visiting every area`.

### Task 10: Balap Uji Coba

**Files:** Create `course.ts` + test. Modify `Markers.tsx`, `layout.ts`, `games/trail.ts`, `WorkshopMinimap.tsx`.

**Interfaces (produces):** `COURSE: readonly Stop[]` (10 ring, r 3), `raceGame(): Game<{ next: number }>` memakai `trailGame("race", …)`.

- [ ] Test: ring berurutan; waktu mulai saat ring pertama dilewati, tanpa bel; lintasan tidak melewati garis area mana pun dan tidak terhalang benda padat selebar 3 unit; pengendara otomatis dengan kecepatan penuh menyelesaikannya dalam 25 sampai 45 detik; menjauh lebih dari 60 unit dari lintasan menghentikan.
- [ ] Jalankan; Expected: FAIL. Implementasikan; Expected: PASS.
- [ ] Ring berikutnya disorot dan bernomor, dan ring tampil di minimap selama balapan. Commit `feat(workshop): test-field ring race`.

### Task 11: Pemeriksaan akhir

- [ ] E2E: "a lantern can be collected", "the race can be started and stopped", "without any machine model every game can still be finished".
- [ ] Pengukuran dan pemeriksaan penuh seperti Task 6. Commit `test(workshop): e2e for lanterns and the race`.
- [ ] Satu pemeriksa akhir atas seluruh tahap, satu putaran perbaikan, lalu serahkan ke Miftahul. **Berhenti sampai dinilai.**
