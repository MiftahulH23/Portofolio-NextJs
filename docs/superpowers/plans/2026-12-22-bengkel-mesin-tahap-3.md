# Bengkel Mesin — Tahap 3 (Area, Mesin, dan Papan) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Keenam area di `/bengkel` punya mesin yang hidup saat didekati, kartu informasi, dan delapan papan, sehingga isi portofolio bisa dibaca sambil bersepeda.

**Architecture:** Benda mekanis dibuat di 3D Builds, lalu dikonversi ke GLB dengan skrip Tahap 1. Jumlah gigi, stasiun, dan mesin dihitung dari `src/content` oleh TypeScript murni di `src/world/workshop/`; model hanya berupa modul yang diulang. Renderer membaca keadaan hidup/mati tiap area dari simulasi. Kartu memakai isi `GateContent` yang sama dengan Kota Neon.

**Tech Stack:** Sama dengan Tahap 1 dan 2. Tidak ada dependency baru.

**Spec:** `docs/superpowers/specs/2026-12-22-bengkel-mesin-design.md` (bagian 3.1, 3.3, 5, 6, 7, dan 9 butir 3)

**Cakupan:** hanya butir 3 dari spec bagian 9, ditambah lampu jalan dan kincir air (disetujui Miftahul, 2026-12-22). Belum termasuk: kereta dan robot (tahap 4); roda gigi yang dikumpulkan, Mesin Utama, balapan, dan dialog "Penjelajahan selesai" (tahap 5); layar pembuka dan warna `/ringkas` (tahap 6).

## Global Constraints

- Kerja di branch `feat/bengkel-mesin`. Tidak ada push atau merge tanpa izin Miftahul.
- `/`, `/ringkas`, dan seluruh perilaku Kota Neon tidak berubah, termasuk gerbang yang sudah dikunjungi di sana.
- `src/world/workshop/` tidak mengimpor React atau three.
- Jumlah gigi, stasiun, dan mesin mengikuti `src/content`. Tidak ada fakta yang dikarang.
- Artifact 3D Builds privat dan tidak memuat data pribadi. Tulisan (nama teknologi, proyek, perusahaan) ditempel di website, tidak pernah di dalam model.
- Total `public/models/` ≤ 3 MB. Tiap model baru ≤ 220 KB.
- ≤ 300 ribu segitiga dan ≤ 150 draw call di tier tinggi; ≤ 120 ribu segitiga di tier rendah. Laptop ≥ 55 fps.
- Model yang gagal dimuat diganti bentuk sederhana. Tabrakan tidak bergantung pada model.
- Reduced-motion: mesin diam dalam pose "hidup".
- Pulau tetap ramai: test "no stretch of road looks empty" harus tetap lulus.
- Teks yang tampil ada dalam EN dan ID. Kontras teks ≥ 4,5:1.
- Pesan commit diakhiri baris `Co-Authored-By` yang berlaku di sesi.

## Review Focus

1. Isi portofolio berubah (proyek kelima, satu pekerjaan, kelompok keahlian berisi 1 atau 12 teknologi): mesin menyesuaikan, tidak ada yang bertumpuk atau hilang (Task 3, 4, 5).
2. Bolak-balik di depan area, atau parkir tepat di garisnya: kartu tidak berkedip atau terbuka berulang, mesin tidak hidup-mati (Task 2).
3. Kartu terbuka di HP: sepeda, minimap, dan tombol sentuh tetap terlihat dan bisa dipakai (Task 2).
4. Koneksi lambat atau model gagal: area tetap dikenali, kartu tetap terbuka (Task 2, 3).
5. Mesin baru menutup jalan keluar atau menjebak sepeda (Task 3–7, lewat test Tahap 2 yang sama).

## File Structure

| File | Tanggung jawab |
|---|---|
| `src/world/workshop/areas.ts` | Garis area, pelacak masuk, tingkat hidup tiap mesin |
| `src/world/workshop/machines.ts` | Letak modul mesin dari isi portofolio, beserta tabrakannya |
| `src/world/workshop/boards.ts` | Letak delapan papan |
| `src/world/workshop/layout.ts` | Lokasi proyek diganti mesin, papan, dan kincir air |
| `src/components/workshop/machines/*.tsx` | Satu renderer per mesin |
| `src/components/workshop/Machine.tsx` | Muat saat dekat, bentuk sederhana saat jauh atau gagal |
| `src/components/workshop/WorkshopCard.tsx` | Kartu kertas krem |
| `src/components/workshop/board-painter.ts`, `Boards.tsx` | Papan bengkel bercat dan blueprint |
| `design/3d-builds/<nama>/` → `public/models/<nama>.glb` | Sumber dan hasil model |

## Model 3D Builds

Dibuat satu per satu dengan urutan ini. Satuan dan sumbu seperti Tahap 1 (mm, Z ke atas, depan −Y).

| Artifact | Nama GLB | Bagian yang bergerak (node) | Segitiga |
|---|---|---|---|
| Menara Gigi | `gear-tower` | `crown` | 14 ribu |
| Roda Gigi Keahlian | `skill-gear` | (satu benda, dipakai berulang) | 700 |
| Jalur Perakitan | `assembly` | `station_arm`, `roller`; `belt`, `station` diam | 10 ribu |
| Mesin Medali | `machine-awards` | `press`, `wheel` | 7 ribu |
| Mesin Pemilah | `machine-sorter` | `drum`, `flap` | 7 ribu |
| Mesin Rak | `machine-shelves` | `lift`, `wheel` | 7 ribu |
| Mesin Teh | `machine-tea` | `stirrer`, `valve` | 7 ribu |
| Meja Gambar | `drafting-table` | `rail`, `pen` | 9 ribu |
| Menara Pos | `post-tower` | `flag`, `hatch` | 12 ribu |
| Lampu Jalan | `street-lamp` | — | 700 |
| Kincir Air | `water-mill` | `wheel` | 10 ribu |

Empat mesin proyek mengikuti proyeknya: SIPRESMA (prestasi mahasiswa) → medali, LPS (pengelolaan sampah) → pemilah, Indogrosir SCM → rak barang, Es Teh SCM → teh.

---

### Task 1: Sisa Tahap 2

**Files:** Modify `ride.ts`, `ride.test.ts`, `Daylight.tsx`, `e2e/workshop.spec.ts`

- [ ] **Step 1: Tulis test yang gagal.**

```ts
test("entering the bridge near its edge never snaps the bike sideways", () => { /* lateral ±5.9, kedua arah: geser menyamping ≤ 0.12 per langkah */ });
```

- [ ] **Step 2: Jalankan** → FAIL. Batas pagar menyempit dari 6 ke 5,2 selama 8 unit pertama dek. Jalankan lagi → PASS.
- [ ] **Step 3:** Satu benih test air acak memakai `createLayout(net).obstacles`. E2E danau: `shoreDistance` pada posisi akhir ≥ 2,9.
- [ ] **Step 4:** Saat tier turun ke `low`, peta bayangan matahari dilepas (`light.shadow.map.dispose()`, lalu `null`).
- [ ] **Step 5: Commit.** `fix(workshop): smooth bridge entry and stage 2 leftovers`

---

### Task 2: Garis area, kartu, dan minimap

**Files:** Create `areas.ts`, `areas.test.ts`, `WorkshopCard.tsx`, `WorkshopCard.test.tsx`; Modify `ride-ref.ts`, `WorkshopCanvas.tsx`, `WorkshopHud.tsx`, `WorkshopMinimap.tsx`

**Interfaces — Produces:**

```ts
export interface AreaLine { key: AreaKey; index: number; x: number; z: number; dx: number; dz: number }
export const AREA_LINES: readonly AreaLine[];                       // di AREAS, searah jalan
export function createAreaTracker(): { update(x: number, z: number): AreaKey | null };
export type Life = Record<AreaKey, number>;                          // 0 diam … 1 hidup penuh
export function stepLife(life: Life, x: number, z: number, dt: number): Life;
export const workshopStore: WorldStore;                              // createWorldStore() sendiri, terpisah dari Kota Neon
```

- Aturan masuk/keluar sama dengan `GateTracker` (masuk ±1,6 memanjang, keluar ±2,6), selebar jalan.
- Hidup mulai pada jarak 45, padam pada 60, berubah 0,8 per detik.
- Kartu: kertas krem, garis kiri berwarna area, teks gelap, dengan `GateContent` dan `gateTitle` yang ada. Warnanya diatur dengan menimpa variabel `--color-ink-*` dan `--gate` di pembungkus kartu, bukan mengubah `GateContent`. Tidak modal; Esc dan ✕ menutup; di HP mulai ringkas.
- Minimap: area yang sudah dikunjungi diberi centang, bukan hanya beda warna.

- [ ] **Step 1: Tulis test yang gagal.**

```ts
test("crossing an area line opens its card once, in both directions", () => {});
test("standing on the line or weaving across it does not reopen the card", () => {});
test("an autopilot lap opens all six cards in the order 1 2 3 4 6 5", () => {});
test("a machine wakes within 45, sleeps past 60 and does not flicker in between", () => {});
test("the card shows the same content as the summary, in both languages", () => {});
test("Escape and the close button close the card, and the rider keeps control", () => {});
test("visiting areas here leaves the city's visited gates alone", () => {});
```

- [ ] **Step 2: Jalankan** → FAIL. **Step 3: Implementasikan. Step 4: Jalankan lagi** → PASS.
- [ ] **Step 5: Lihat hasilnya** di 1280×720 dan 390×844.
- [ ] **Step 6: Commit.** `feat(workshop): area cards and visited areas`

---

### Task 3: Menara Gigi (keahlian)

**Files:** Create `machines.ts`, `machines.test.ts`, `Machine.tsx`, `machines/GearTower.tsx`; model `gear-tower`, `skill-gear`; Modify `layout.ts`

**Interfaces — Produces:**

```ts
export interface GearSpot { label: string; face: number; x: number; y: number; turn: 1 | -1; phase: number }
export function gearTrain(groups: readonly { group: string; items: readonly string[] }[]): { faces: number; height: number; gears: GearSpot[] };
export function machineSolids(content: MachineContent): Record<AreaKey, Circle[]>; // relatif terhadap lahan area
// Machine.tsx
export function Machine(props: { url: string; at: Circle; wake: number; standIn: ReactNode; children: (model: Group) => ReactNode }): JSX.Element;
```

- Satu sisi menara per kelompok keahlian, satu gigi per teknologi, tersusun zig-zag. Gigi bersebelahan bersentuhan dan berputar berlawanan. Tinggi menara mengikuti kelompok terbanyak.
- `Machine` mulai mengunduh pada jarak 140, memakai bentuk sederhana sebelum itu dan pada jarak lebih dari 110.
- Tulisan semua gigi berada di satu tekstur.

- [ ] **Step 1: Tulis test yang gagal.**

```ts
test("every skill gets one gear, and none is invented", () => {});
test("neighbouring gears touch, mesh and turn opposite ways", () => { /* jarak pusat = 2 × radius jarak bagi ± 0.01 */ });
test("groups of 1 and 12 skills still fit without overlap", () => {});
test("a model that fails to load leaves a recognisable stand-in", () => {});
```

- [ ] **Step 2: Jalankan** → FAIL.
- [ ] **Step 3: Buat model** di 3D Builds, konversi, dan implementasikan. Menara baja hijau setinggi 14 m, atap tembaga, tangga, poros, dan mahkota gigi yang berputar.
- [ ] **Step 4: Jalankan lagi** → PASS, termasuk seluruh test tata letak Tahap 2.
- [ ] **Step 5: Commit.** `feat(workshop): gear tower for the skills`
- [ ] **Step 6: Tunjukkan foto ke Miftahul dan berhenti** sampai gayanya disetujui. Ini mesin besar pertama, dan mesin berikutnya mengikuti gayanya.

---

### Task 4: Jalur Perakitan (pengalaman)

**Files:** Create `machines/AssemblyLine.tsx`; model `assembly`; Modify `machines.ts`, `machines.test.ts`

```ts
export interface Station { title: string; org: string; years: string; x: number }
export function assemblyLine(experience: readonly Experience[]): { length: number; stations: Station[] };
```

- Satu stasiun per pekerjaan, dari yang paling lama ke yang terbaru. Peti berjalan di sabuk dan bertambah satu bagian di tiap stasiun. Papan stasiun memuat jabatan, tempat, dan tahun.

- [ ] **Step 1: Test yang gagal:** `"one station per job, oldest first, with its real title and years"`, `"one job and six jobs both fit on the ground"`.
- [ ] **Step 2–4:** FAIL → buat model dan implementasikan → PASS. **Step 5: Commit.** `feat(workshop): assembly line for the work history`

---

### Task 5: Lapangan Uji Mesin (proyek)

**Files:** Create `machines/ProjectMachines.tsx`; empat model `machine-*`; Modify `machines.ts`, `machines.test.ts`

```ts
export type MachineKind = "awards" | "sorter" | "shelves" | "tea";
export function projectMachines(projects: readonly Project[]): { slug: string; title: string; kind: MachineKind; x: number; z: number; turn: number }[];
```

- Jenis mesin menurut `slug`; proyek yang tidak dikenal mendapat `shelves`. Tersusun melengkung menghadap jalan, dengan papan judul proyek.

- [ ] **Step 1: Test yang gagal:** `"each project has its own machine"`, `"an unknown project still gets a machine"`, `"one to six projects fit without touching"`.
- [ ] **Step 2–4:** FAIL → buat keempat model satu per satu dan implementasikan → PASS. **Step 5: Commit.** `feat(workshop): a machine for each project`

---

### Task 6: Ruang Gambar (pendidikan)

**Files:** Create `machines/DraftingTable.tsx`; model `drafting-table`; Modify `machines.ts`, `machines.test.ts`

```ts
export function penAt(progress: number): { x: number; y: number; down: boolean }; // jalur blueprint, 0 … 1
```

- Meja gambar setinggi 9 m, miring menghadap jalan. Pena menggambar blueprint: topi wisuda, gelar, dan institusi dari `content.education`. Gambar selesai dalam 14 detik, ditahan 6 detik, lalu diulang.

- [ ] **Step 1: Test yang gagal:** `"the pen never leaves the sheet and moves without jumps while it is down"`.
- [ ] **Step 2–4:** FAIL → buat model dan implementasikan → PASS. **Step 5: Commit.** `feat(workshop): drafting table for the education`

---

### Task 7: Menara Pos (kontak)

**Files:** Create `machines/PostTower.tsx`; model `post-tower`; Modify `machines.ts`, `machines.test.ts`

```ts
export function letterAt(progress: number): { x: number; y: number; z: number }; // sepanjang tabung, 0 … 1
```

- Menara bata setinggi 13 m dengan jam, kotak surat besar, dan tabung kaca melingkar yang dilalui surat.

- [ ] **Step 1: Test yang gagal:** `"letters stay inside the tube from the hatch to the box"`.
- [ ] **Step 2–4:** FAIL → buat model dan implementasikan → PASS. **Step 5: Commit.** `feat(workshop): post tower for the contact details`

---

### Task 8: Delapan papan informasi

**Files:** Create `boards.ts`, `boards.test.ts`, `board-painter.ts`, `Boards.tsx`; Modify `layout.ts`

- Pasangan isi depan/belakang sama dengan `BOARDS` Kota Neon, lewat `resolveFace`. Letak baru: tersebar di lingkar, di sisi kiri arah datang, minimal 25 unit dari garis area.
- Dua gaya: papan kayu bercat krem, dan blueprint biru dengan garis putih. Teks isi setara tinggi ≥ 0,45 unit agar terbaca dari jalan.

- [ ] **Step 1: Test yang gagal:** `"eight boards, two faces each, with the same content as before"`, `"boards stand clear of roads, areas and each other"`, `"no text is cut off in either language"`.
- [ ] **Step 2–4:** FAIL → implementasikan → PASS. **Step 5: Lihat kedelapan papan.** **Step 6: Commit.** `feat(workshop): painted and blueprint boards`

---

### Task 9: Lampu jalan dan kincir air

**Files:** Create `machines/WaterMill.tsx`, `Lamps.tsx`; model `street-lamp`, `water-mill`; Modify `layout.ts`, `Scenery.tsx`

- Lampu dari 3D Builds dipakai dalam jarak 105; lebih jauh dari itu memakai versi kode yang ada. Semua lampu dekat digambar sekali (instanced).
- Rumah kincir berdiri di tepi danau, terlihat dari jembatan. Rodanya menyentuh air dan terus berputar, kecuali reduced-motion.

- [ ] **Step 1: Test yang gagal:** `"the mill's wheel dips into the lake while its house stands on land"`.
- [ ] **Step 2–4:** FAIL → buat model dan implementasikan → PASS. **Step 5: Commit.** `feat(workshop): street lamps and a water mill`

---

### Task 10: Verifikasi dan penilaian

**Files:** Modify `e2e/workshop.spec.ts`

- [ ] **Step 1: E2E:** `"riding past an area opens its card, and again on the next pass"`, `"cards work on a phone without covering the controls"`, `"without any machine model the areas and cards still work"`.
- [ ] **Step 2: Ukur** di enam area pada RTX 3050 dan Intel UHD, dan catat ukuran total model. Bila melewati anggaran: turunkan jarak detail dulu, lalu segitiga model.
- [ ] **Step 3: Jalankan semuanya:** `npm run lint`, `npm run test`, `npm run build`, `npm run test:e2e` → semua lulus, termasuk Kota Neon.
- [ ] **Step 4: Commit.** `test(workshop): e2e for areas and cards`
- [ ] **Step 5: Serahkan.** Foto tiap area, angka kinerja, dan kekurangan yang diketahui. **Berhenti di sini** sampai Miftahul menilai.
