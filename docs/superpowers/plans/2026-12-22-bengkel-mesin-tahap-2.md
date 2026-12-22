# Bengkel Mesin — Tahap 2 (Peta Pulau) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** `/bengkel` menjadi seluruh pulau: jalan lingkar berkelok naik-turun, danau dengan jembatan, dan minimap, sehingga Miftahul bisa bersepeda satu putaran penuh.

**Architecture:** Jaringan jalan (`net.ts`), bentuk pulau (`island.ts`), dan tata letak benda (`layout.ts`) berupa TypeScript murni di `src/world/workshop/`. Simulasi `ride.ts` menggantikan `slice.ts`. Renderer Tahap 1 dipakai ulang dan membaca data itu. Ketinggian tanah dan ketinggian yang dilalui sepeda dipisah, karena jembatan melayang di atas danau.

**Tech Stack:** Sama dengan Tahap 1. Tidak ada dependency baru.

**Spec:** `docs/superpowers/specs/2026-12-22-bengkel-mesin-design.md` (bagian 3.1, 3.2, 3.5, 6, 7, dan 9 butir 2)

**Peta:** `docs/superpowers/prototypes/bengkel-mesin-peta.svg`

**Cakupan:** hanya butir 2 dari spec bagian 9. Belum termasuk: mesin tiap area, kartu informasi, dan papan (tahap 3); kereta dan robot (tahap 4); mini game (tahap 5). Lima area lain ditandai tiang nomor sederhana dari kode. Tidak ada model 3D Builds baru, jadi tahap ini tidak memakai kuota 3D Builds.

## Global Constraints

- Kerja di branch `feat/bengkel-mesin`. Tidak ada push atau merge tanpa izin Miftahul.
- `/`, `/ringkas`, dan seluruh perilaku Kota Neon tidak berubah.
- `src/world/workshop/` tidak mengimpor React atau three.
- Kemiringan jalan maksimum 10%. Tanjakan mengurangi laju tertinggi hingga 20%, turunan menambah hingga 15%.
- Beda tinggi jalan 0–14. Setiap (x, z) punya satu ketinggian yang dilalui.
- Laptop kelas menengah ≥ 55 fps, HP kelas menengah ≥ 30 fps.
- ≤ 300 ribu segitiga dan ≤ 150 draw call di tier tinggi; ≤ 120 ribu segitiga di tier rendah.
- Bayangan dinamis hanya di tier `high`.
- Kamera geser dan sifatnya dari Tahap 1 dipertahankan, begitu pula rasa bersepeda di jalan datar.
- Teks yang tampil ada dalam EN dan ID di `src/content/ui.ts`. Kontras teks HUD ≥ 4,5:1.
- Pesan commit diakhiri baris `Co-Authored-By` yang berlaku di sesi.

## Review Focus

1. Sepeda keluar jalan lalu menuju danau atau laut, termasuk mundur dan ngebut: tertahan halus di tepi, bisa berbelok pergi, tidak pernah masuk air (Task 3).
2. Naik dan turun jembatan, dan menabrak pagar jembatan: tinggi tidak melompat, sepeda tidak jatuh atau terlempar ke tanah di bawahnya (Task 2, 3).
3. Pengunjung tersesat di rumput: minimap menunjukkan posisi dan arah pulang (Task 6).
4. Sepeda terjepit di antara pohon, bangunan, dan tepi air: selalu ada jalan keluar (Task 3, 5).
5. Koneksi lambat: sepeda pengganti tampil selama model diunduh, bukan sepeda yang tak terlihat (Task 7).

## File Structure

| File | Tanggung jawab |
|---|---|
| `src/world/workshop/road.ts` | Kurva; ditambah kurva tertutup |
| `src/world/workshop/net.ts` | Jalan lingkar + jembatan, titik terdekat pada jaringan |
| `src/world/workshop/island.ts` | Bentuk danau dan pulau, `groundHeight`, `rideHeight` |
| `src/world/workshop/ride.ts` | Simulasi per langkah (menggantikan `slice.ts`) |
| `src/world/workshop/layout.ts` | Posisi bangunan, pohon, lampu, penanda area, dan tabrakannya |
| `src/world/workshop/map-view.ts` | Proyeksi minimap |
| `src/components/workshop/Ground.tsx`, `Water.tsx`, `Bridge.tsx`, `Scenery.tsx`, `AreaSigns.tsx` | Renderer |
| `src/components/workshop/WorkshopHud.tsx`, `WorkshopMinimap.tsx` | HUD pratinjau |
| Dihapus | `slice.ts`, `terrain.ts`, `landscape.ts` beserta test-nya, setelah perilakunya pindah |

---

### Task 1: Jaringan jalan

**Files:** Modify `road.ts`; Create `net.ts`; Test `road.test.ts`, `net.test.ts`

**Interfaces — Produces:**

```ts
// road.ts
export function createRoad(points: readonly Vec3[], options?: { step?: number; closed?: boolean }): RoadPath; // RoadPath + { closed: boolean }
// net.ts
export type RoadId = "loop" | "bridge";
export interface NetHit extends RoadHit { road: RoadId }
export interface RoadNet { loop: RoadPath; bridge: RoadPath; nearest(x: number, z: number): NetHit; nearestOn(id: RoadId, x: number, z: number): RoadHit }
export const LOOP_POINTS: readonly Vec3[]; export const BRIDGE_POINTS: readonly Vec3[];
export function createNet(): RoadNet;
export type AreaKey = GateKey;                       // tipe dari ../gates
export const AREAS: readonly { key: AreaKey; index: number; x: number; z: number }[];
```

Titik lingkar (x, y, z), tertutup:
(112,0,−78) (112,0,−46) (120,1,−12) (118,1.2,14) (106,3.6,46) (113,6.2,76) (92,9.4,104) (54,12,108) (16,14,124) (−24,13,122) (−54,10,98) (−88,7,96) (−118,3.6,66) (−112,1.4,30) (−122,1,4) (−120,1,−22) (−108,1,−54) (−114,1,−86) (−88,1,−112) (−50,1,−104) (−12,1,−122) (28,0.6,−108) (62,0.2,−122) (98,0,−108)

Jembatan, terbuka: (120.45,1.17,0) (98,1.2,−4) (62,3,−22) (24,4,−40) (−24,4,−40) (−62,3,−24) (−98,1.1,−9) (−122.6,0.98,−8). Titik pertama dan terakhir digeser ke titik terdekat pada lingkar, termasuk tingginya.

Pusat area, digeser ke jalan: 1 profile (112,−52), 2 skills (110,60), 3 experience (16,124), 4 projects (−103,82), 5 education (8,−115), 6 contact (−110,−66).

`nearest` dipakai ribuan kali saat medan dibuat, jadi sampel dikelompokkan dalam kotak grid 16 unit dan pencarian melebar dari kotak terdekat. Hasilnya harus sama dengan pencarian penuh.

- [ ] **Step 1: Tulis test yang gagal.**

```ts
test("a closed road joins without a gap, kink or step", () => { /* sampel pertama = terakhir; selisih arah < 0.1 rad; s naik terus */ });
test("no road is steeper than 10% or turns tighter than 12 units", () => {});
test("both bridge ends meet the loop at the same place and height", () => { /* jarak < 0.05, beda y < 0.02 */ });
test("the loop is about 860 units and never comes within 40 of itself", () => {});
test("the quick search agrees with a full search", () => { /* 500 titik acak berbenih: jarak sama ± 1e-6 */ });
test("every area sits on the loop, in the order 1 2 3 4 6 5 along it", () => {});
```

- [ ] **Step 2: Jalankan** `npx vitest run src/world/workshop` → test baru FAIL.
- [ ] **Step 3: Implementasikan.**
- [ ] **Step 4: Jalankan lagi** → PASS.
- [ ] **Step 5: Commit.** `feat(workshop): loop road and bridge network`

---

### Task 2: Pulau, danau, dan ketinggian

**Files:** Create `island.ts`, `island.test.ts`

**Interfaces — Consumes:** Task 1. **Produces:**

```ts
export const WATER_LEVEL = -0.9;
export const MACHINE = { x: 0, z: 14, r: 12 };                 // tempat Mesin Utama (tahap 5)
export function shoreDistance(x: number, z: number): number;   // jarak ke air terdekat; positif di darat, negatif di air
export function onBridge(net: RoadNet, x: number, z: number): RoadHit | null; // dek di atas air, |lateral| ≤ 6
export function groundHeight(net: RoadNet, x: number, z: number): number;     // tanah dan dasar danau
export function rideHeight(net: RoadNet, x: number, z: number): number;       // dek jembatan bila onBridge, selain itu groundHeight
```

- Danau: pusat (0, 6), radius `62 + 6·sin(3θ + 0.6) + 4·cos(2θ)`. Pulau: pusat (0, 0), radius `172 + 7·sin(3θ + 1) + 5·cos(5θ)`.
- Tanah di dalam 6 unit dari jalan = tinggi jalan. Di luar itu bercampur dalam 14 unit ke bukit yang lebar: rata-rata tinggi jalan berbobot 1/jarak², dari satu titik tiap 12 unit. Jadi tidak ada tebing di samping jalan setinggi 14.
- Mendekati air, tanah turun mulus ke `WATER_LEVEL` dalam 16 unit terakhir, lalu ke dasar −3.
- Bagian jembatan di darat mengikuti tanah seperti jalan biasa.

- [ ] **Step 1: Tulis test yang gagal.**

```ts
test("the ground is level with the road across its whole width", () => { /* sampel tiap 20 unit, lateral −5.9, 0, 5.9 */ });
test("riding the whole loop and the bridge, height never steps", () => { /* maju 0.1: |Δ| ≤ 0.02 */ });
test("driving off the road anywhere is smooth", () => { /* grid 2 unit di darat: beda tetangga 0.25 unit ≤ 0.2 */ });
test("the lake and the sea are below the water, the land by the road is not", () => {});
test("the bridge clears the water by at least 2 at its middle and the machine by 30", () => {});
```

- [ ] **Step 2: Jalankan** → FAIL. **Step 3: Implementasikan. Step 4: Jalankan lagi** → PASS.
- [ ] **Step 5: Commit.** `feat(workshop): island, lake and land heights`

---

### Task 3: Bersepeda bebas di pulau

**Files:** Create `ride.ts`, `ride.test.ts`; Delete `slice.ts`, `slice.test.ts`, `terrain.ts`, `terrain.test.ts`, `landscape.ts`, `landscape.test.ts`; Modify `src/components/workshop/slice-ref.ts` → `ride-ref.ts`

**Interfaces — Consumes:** Task 1–2; `stepBike`, `resolveCollisions`. **Produces:**

```ts
export interface RideState { bike: BikeState; y: number; pitch: number; power: number; gateOpen: number; gateWanted: boolean }
export interface Obstacles { rects: readonly Rect[]; circles: readonly Circle[] }
export const START: { x: number; z: number; heading: number };  // (112, −74), menghadap +z
export const MAIN_GATE: { x: number; z: number; yaw: number };  // di area 1, menghadap arah jalan
export function createRide(): { net: RoadNet; state: RideState };
export function stepRide(net: RoadNet, obstacles: Obstacles, s: RideState, input: BikeInput, rawDt: number): RideState;
```

- Nilai dan perilaku dari `slice.ts` dipertahankan: `gradePower`, `POWER_RATE`, `HELD_SPEED`, jarak gerbang yang bertambah menurut laju, `pitch` dari tinggi di kedua roda.
- Tepi air: sepeda ditahan pada `shoreDistance ≥ 3`, didorong searah gradien, dan hanya kehilangan laju yang mengarah ke air. Pengecualian: `onBridge`.
- Pagar jembatan: di atas air, `|lateral| ≤ 5.2`.
- Tabrakan memakai ulang `resolveCollisions` untuk pilar gerbang, daun pintu yang terbuka (dua lingkaran per daun), dan `obstacles`.

- [ ] **Step 1: Tulis test yang gagal.** Test `slice.test.ts` yang masih berlaku dipindahkan (tanjakan, turunan, parkir, dt besar, pintu, tertahan lalu berbelok pergi, rumput tanpa sentakan), ditambah:

```ts
test("an autopilot rides the full loop both ways in 40 to 75 seconds", () => { /* tidak pernah keluar jalan, laju > 5 setelah 3 detik */ });
test("an autopilot crosses the bridge both ways", () => {});
test("from anywhere on land, no steering reaches the water", () => { /* 200 mulai acak × 20 detik input acak, termasuk mundur dan boost: shoreDistance ≥ 2.9 atau onBridge */ });
test("scraping along the bridge rail keeps the rider on the deck", () => { /* y tidak pernah berubah > 0.3 per langkah */ });
test("an open door leaf cannot be ridden through", () => {});
```

- [ ] **Step 2: Jalankan** → FAIL. **Step 3: Implementasikan. Step 4: Jalankan** `npx vitest run src/world` → PASS, termasuk Kota Neon.
- [ ] **Step 5: Commit.** `feat(workshop): ride anywhere on the island`

---

### Task 4: Tampilan pulau, air, dan jembatan

**Files:** Modify `Ground.tsx`, `FollowCamera.tsx`, `Daylight.tsx`, `MainGate.tsx`, `WorkshopBike.tsx`, `SoftShadow.tsx`, `WorkshopCanvas.tsx`; Create `Water.tsx`, `Bridge.tsx`

- [ ] **Step 1:** Medan 380×380 unit, sel 3 unit di tier `high`. Warna: rumput, tepi jalan, pasir di tepi air, dan batu di lereng yang curam. Paving menutup persimpangan tanpa garis tepi yang memotong jalan lain.
- [ ] **Step 2:** `Water`: satu permukaan untuk danau dan laut dengan riak halus dari shader; diam pada reduced-motion.
- [ ] **Step 3:** `Bridge`: dek papan kayu, pagar, dan rangka lengkung baja hijau dengan sambungan terlihat, serta tiang ke dasar danau. Digabung per bahan.
- [ ] **Step 4:** Kamera memakai `rideHeight` saat di jembatan dan tetap minimal 1,2 di atas tanah serta air. Seretan kamera tidak berubah.
- [ ] **Step 5:** Hook uji `window.__workshop` tetap `{ tp, state }`.
- [ ] **Step 6: Lihat hasilnya.** Screenshot: gerbang, tanjakan utara, titik tertinggi menghadap danau, jembatan, dan sambungan jembatan dari dekat. Perbaiki yang terlihat salah.
- [ ] **Step 7: Commit.** `feat(workshop): island, water and bridge`

---

### Task 5: Pemandangan dan penanda area

**Files:** Create `layout.ts`, `layout.test.ts`, `AreaSigns.tsx`; Modify `Scenery.tsx`

**Interfaces — Produces:**

```ts
export interface Placed { x: number; z: number; turn: number; scale: number }
export interface Layout {
  factories: Placed[]; sheds: Placed[]; waterTower: Placed; trees: (Placed & { kind: "round" | "pine"; tint: number })[];
  lamps: Placed[]; fences: { road: RoadId; from: number; to: number; side: 1 | -1 }[]; crates: Placed[];
  signs: (Placed & { key: AreaKey })[]; reserved: Circle[]; obstacles: Obstacles;
}
export function createLayout(net: RoadNet, seed?: number): Layout;
```

- `reserved`: lahan kosong radius 22 untuk mesin di area 2–6, di sisi jalan yang menghadap danau. Tahap 3 membangun di sana.
- Pagar hanya di sisi luar tikungan dan di jalan setinggi ≥ 6, dengan celah tiap 30 unit, supaya pengunjung bebas keluar-masuk rumput.
- **Pulau harus ramai, bukan tanah kosong (permintaan Miftahul, 2026-12-22).** Dari titik mana pun di jalan, dalam radius 45 unit ada minimal 12 benda, termasuk minimal 1 bangunan atau benda besar dalam radius 70. Isinya: 2 pabrik, sekitar 14 rumah dan bengkel kecil, 2 kincir angin, menara air, dermaga dengan perahu, pipa, tumpukan peti dan kayu, sekitar 220 pohon, semak, batu, dan kebun bunga. Lahan `reserved` diisi pagar proyek, perancah, dan tumpukan bahan sampai tahap 3.
- Geometri dibagi 3×3 wilayah agar yang di luar pandangan tidak digambar.
- Penanda area 2–6: tiang bercat dengan nomor dan nama dari `ui.world.gates`, satu warna per area.

- [ ] **Step 1: Tulis test yang gagal.**

```ts
test("nothing solid stands on a road, in water or on reserved ground", () => { /* jarak ke jalan ≥ 8.5 */ });
test("solid things leave at least 2.5 units between them, so no one gets wedged", () => {});
test("each area has its sign beside the road", () => {});
test("no stretch of road looks empty", () => { /* tiap 10 unit: ≥ 12 benda dalam 45, ≥ 1 bangunan atau benda besar dalam 70 */ });
test("the same seed gives the same island", () => {});
test("random riding among the obstacles always finds a way out", () => { /* 100 mulai acak: bergerak > 15 unit dalam 20 detik dengan gas + belok acak */ });
```

- [ ] **Step 2: Jalankan** → FAIL. **Step 3: Implementasikan. Step 4: Jalankan lagi** → PASS.
- [ ] **Step 5: Lihat hasilnya** di keenam area, lalu perbaiki.
- [ ] **Step 6: Commit.** `feat(workshop): island scenery and area signs`

---

### Task 6: Minimap dan HUD kecil

**Files:** Create `map-view.ts`, `map-view.test.ts`, `WorkshopMinimap.tsx`, `WorkshopHud.tsx`, `WorkshopHud.test.tsx`; Modify `WorkshopPreview.tsx`, `ui.ts`

**Interfaces — Produces:**

```ts
export const MAP_SPAN = 380;
export const toMap = (x: number, z: number, size: number) => ({ mx: (0.5 - x / MAP_SPAN) * size, my: (0.5 - z / MAP_SPAN) * size });
export function nearestArea(net: RoadNet, x: number, z: number): { key: AreaKey; distance: number }; // jarak lurus, dibulatkan ke meter
```

- Peta: pulau hijau, danau biru, jalan krem, jembatan bergaris kayu, enam lingkaran bernomor, dan panah pengendara. Latar statis digambar sekali; panah diperbarui 15 kali per detik.
- HUD: laju, dan teks area terdekat, misalnya `Projects · 85 m`. Gaya kertas krem dengan teks gelap, bukan panel hitam. Tata letak HP mengikuti minimap Kota Neon.
- Peta `aria-hidden`. Nama area terdekat diumumkan ke pembaca layar hanya saat areanya berganti.

| Kunci (`world.workshop`) | EN | ID |
|---|---|---|
| `near` | `{name} · {m} m` | `{name} · {m} m` |
| `nearLabel` | Nearest area | Area terdekat |

- [ ] **Step 1: Tulis test yang gagal.**

```ts
test("the map is mirrored so a left turn goes left on screen", () => {});
test("the whole island fits on the map", () => { /* semua sampel jalan dan tepi pulau di dalam 0..size */ });
test("the HUD names the nearest area in both languages", () => {});
test("the area is announced once per change, not every metre", () => {});
```

- [ ] **Step 2: Jalankan** → FAIL. **Step 3: Implementasikan. Step 4: Jalankan lagi** → PASS.
- [ ] **Step 5: Lihat hasilnya** di 1280×720 dan 390×844: tidak menutupi tombol sentuh, tidak ada scroll horizontal.
- [ ] **Step 6: Commit.** `feat(workshop): minimap and nearest area`

---

### Task 7: Pemuatan dan kinerja

**Files:** Modify `ModelBoundary.tsx`, `WorkshopBike.tsx`, `MainGate.tsx`, `WorkshopCanvas.tsx`, `Ground.tsx`, `Scenery.tsx`; Test `WorkshopBike.test.tsx`

- [ ] **Step 1: Tulis test yang gagal.**

```ts
test("while the model downloads, the stand-in bike is shown and rides", () => { /* useModel di-mock agar menangguhkan */ });
```

- [ ] **Step 2: Jalankan** → FAIL. Pakai bentuk pengganti sebagai fallback Suspense, dan bersihkan geometri serta bahannya saat dilepas. Jalankan lagi → PASS.
- [ ] **Step 3: Tier `low`:** medan bersel 5 unit, setengah jumlah pohon latar (yang punya tabrakan tetap tampil), tanpa bayangan dinamis. `getRuntime(tier)` menerima tier yang benar.
- [ ] **Step 4: Ukur** pada production build dengan `?stats`, 1920×1000, di empat tempat (gerbang, puncak menghadap danau, jembatan, area 5): RTX 3050 sebagai ukuran utama, lalu satu kali di Intel UHD untuk pengunjung tanpa GPU terpisah. Tier `high` harus dalam anggaran segitiga dan draw call. Bila Intel di bawah 55 fps setelah turun ke `low`, terapkan berurutan dan ukur ulang: bahan `MeshLambertMaterial` untuk tanah dan pemandangan, lalu resolusi 0,8 di tier `low`. Catat semua angka.
- [ ] **Step 5: Commit.** `perf(workshop): stand-ins while loading and lighter low tier`

---

### Task 8: Verifikasi dan penilaian

**Files:** Modify `e2e/workshop.spec.ts`

- [ ] **Step 1: E2E.** Sesuaikan test yang ada dengan koordinat baru, dan tambahkan:

```ts
test("riding toward the lake stops at the shore", async ({ page }) => {});
test("the bridge can be crossed", async ({ page }) => { /* tp ke ujung barat, ikuti arah dek 10 detik, y pernah > 3 */ });
test("the minimap and nearest area show on desktop and phone", async ({ page }) => {});
test("a corrupt bike model still gives a rideable preview", async ({ page }) => { /* isi GLB diganti teks acak */ });
```

- [ ] **Step 2: Jalankan semuanya:** `npm run lint`, `npm run test`, `npm run build`, `npm run test:e2e` → semua lulus, termasuk Kota Neon.
- [ ] **Step 3: Commit.** `test(workshop): e2e for the island`
- [ ] **Step 4: Serahkan.** Screenshot, angka kinerja, dan kekurangan yang diketahui. **Berhenti di sini** sampai Miftahul menilai; Tahap 3 direncanakan setelah itu.
