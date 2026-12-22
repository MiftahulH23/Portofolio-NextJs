# Bengkel Mesin — Tahap 1 (Contoh Kecil) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Halaman pratinjau `/bengkel` yang bisa dimainkan: sepeda dan gerbang dari 3D Builds, area Gerbang Utama, dan sepotong jalan menanjak, supaya Miftahul bisa menilai gaya dan kelancarannya.

**Architecture:** Logika baru (kurva jalan, medan, laju tanjakan, langkah simulasi) berupa TypeScript murni di `src/world/workshop/`. Renderer R3F di `src/components/workshop/` membacanya. Skrip konversi mengubah STL dari 3D Builds menjadi GLB ringan yang bagiannya bernama. Kota Neon di `/` tidak berubah pada tahap ini.

**Tech Stack:** Next.js 16, React 19, three 0.180, @react-three/fiber 9, drei 10, Vitest 5, Playwright. Dev dependency baru: `@gltf-transform/core`, `/extensions`, `/functions` (^4.5.1), `meshoptimizer` (^1.3.0).

**Spec:** `docs/superpowers/specs/2026-12-22-bengkel-mesin-design.md`

**Cakupan:** hanya tahap 1 dari spec bagian 9. Tahap 2–6 mendapat rencana sendiri setelah Miftahul menyetujui hasil tahap ini, karena hasilnya menentukan apakah model tetap dari 3D Builds.

## Global Constraints

- Kerja di branch `feat/bengkel-mesin`. Tidak ada push atau merge tanpa izin Miftahul.
- `/`, `/ringkas`, dan seluruh perilaku Kota Neon tidak berubah.
- `src/world/workshop/` tidak mengimpor React atau three.
- Laptop kelas menengah ≥ 55 fps, HP kelas menengah ≥ 30 fps.
- Kemiringan jalan maksimum 10%. Tanjakan mengurangi laju tertinggi hingga 20%, turunan menambah hingga 15%.
- Total model ≤ 3 MB terkompresi untuk seluruh dunia. Jatah tahap ini: sepeda ≤ 400 KB dan ≤ 25.000 segitiga, gerbang ≤ 400 KB dan ≤ 25.000 segitiga.
- Bayangan dinamis hanya di tier `high`. Tier `low` memakai bayangan sederhana.
- Model yang gagal dimuat tidak menghentikan dunia: pakai bentuk pengganti.
- Gaya: siang hangat, logam bercat, kayu terang, kuningan. Krem, merah bata, hijau zamrud, kuning mustard, biru blueprint. Bukan steampunk gelap.
- Teks yang tampil ada dalam EN dan ID di `src/content/ui.ts`.
- Satuan dunia: 1 unit = 1 m, Y ke atas, depan sepeda = +Z. Satuan 3D Builds: mm, Z ke atas, depan = −Y.
- Artifact 3D Builds tetap privat dan tidak memuat data pribadi.
- Pesan commit diakhiri baris `Co-Authored-By` yang berlaku di sesi.

## Review Focus

1. File GLB gagal diunduh atau rusak: sepeda pengganti tampil dan tetap bisa dikendarai (Task 6).
2. Pengunjung mencapai ujung potongan jalan atau menyimpang jauh: tertahan halus di batas, tidak jatuh dan tidak bergetar (Task 4).
3. Tab ditinggalkan lalu dibuka lagi (dt sangat besar): sepeda tidak melompat atau menembus tanah (Task 4).
4. Berhenti di tanjakan tanpa menekan apa pun: sepeda diam, tidak merosot (Task 4).
5. Reduced-motion: gerbang langsung terbuka tanpa animasi berputar, dan kamera tidak bergetar (Task 7).

## File Structure

| File | Tanggung jawab |
|---|---|
| `scripts/models/lib.mjs` | Fungsi konversi STL → GLB |
| `scripts/models/convert.mjs` | CLI: `node scripts/models/convert.mjs <nama>` |
| `design/3d-builds/<nama>/` | Sumber desain (`source/`), STL (`stl/`), `manifest.json` |
| `public/models/<nama>.glb` | Hasil akhir |
| `src/world/workshop/road.ts` | Kurva jalan dengan ketinggian |
| `src/world/workshop/terrain.ts` | Ketinggian tanah di setiap (x, z) |
| `src/world/workshop/slice.ts` | Data dan simulasi potongan tahap 1 |
| `src/components/workshop/materials.ts` | Palet dan bahan menurut nama |
| `src/components/workshop/useModel.ts` | Memuat GLB dan memasang bahan |
| `src/components/workshop/Rider.ts` | Pengendara dan pose kaki |
| `src/components/workshop/WorkshopBike.tsx`, `MainGate.tsx`, `Ground.tsx`, `Scenery.tsx`, `Daylight.tsx`, `FollowCamera.tsx` | Satu renderer per bagian |
| `src/components/workshop/WorkshopCanvas.tsx`, `WorkshopPreview.tsx` | Kanvas dan halaman |
| `src/app/(world)/bengkel/page.tsx` | Route pratinjau, `noindex` |

---

### Task 1: Konversi STL menjadi GLB

Risiko terbesar dikerjakan lebih dulu, dengan STL buatan test.

**Files:**
- Create: `scripts/models/lib.mjs`, `scripts/models/convert.mjs`
- Modify: `package.json` (dev dependency; script `"models": "node scripts/models/convert.mjs"`), `vitest.config.ts` (tambah `"scripts/**/*.test.ts"` ke `include`)
- Test: `scripts/models/lib.test.ts` (baris pertama `// @vitest-environment node`)

**Interfaces:**
- Produces:
  - `toWorld([x, y, z]) → [x / 1000, z / 1000, -y / 1000]`
  - `buildGlb(manifest, readStl: (file: string) => Promise<ArrayBuffer>) → Promise<{ glb: Uint8Array; triangles: number }>`
  - Manifest: `{ name: string; maxTriangles: number; maxBytes: number; nodes: { name: string; parent?: string; pivot: [number, number, number] }[]; parts: { file: string; node: string; material: string }[] }`. `pivot` memakai satuan dunia dan koordinat model utuh. STL diekspor pada posisi terpasang.

- [ ] **Step 1: Buat branch.** `git switch -c feat/bengkel-mesin`, lalu commit spec dan plan ini: `docs: Bengkel Mesin design and stage 1 plan`.
- [ ] **Step 2: Pasang dependency.** `npm i -D @gltf-transform/core@^4.5.1 @gltf-transform/extensions@^4.5.1 @gltf-transform/functions@^4.5.1 meshoptimizer@^1.3.0`
- [ ] **Step 3: Tulis test yang gagal.** Buat STL biner kubus 100 mm lewat `STLExporter` dari three, lalu baca hasilnya dengan `NodeIO`.

```ts
test("toWorld maps CAD front (-Y) to world front (+Z)", () => {
  expect(toWorld([0, -1000, 0])).toEqual([0, 0, 1]);
  expect(toWorld([0, 0, 1000])[1]).toBe(1);
});
test("keeps node names, hierarchy and pivots", async () => {
  // nodes: fork pivot [0,0,0.5]; wheel_front parent fork, pivot [0,0.46,0.62]
  expect(wheel.getParentNode()!.getName()).toBe("fork");
  expect(wheel.getTranslation()).toEqual([0, 0.46, expect.closeTo(0.12)]);
});
test("a part keeps its assembled place after the pivot is removed", async () => {
  // batas dunia hasil == batas toWorld(STL), toleransi 1 mm
});
test("materials carry the manifest name", async () => { /* material.getName() === "brass" */ });
test("simplifies below maxTriangles", async () => { /* bola 20.000 segitiga, maxTriangles 2.000 → triangles <= 2000 */ });
test("rejects a part whose node is not declared", async () => {
  await expect(buildGlb(bad, read)).rejects.toThrow(/unknown node "ghost"/);
});
test("rejects output above maxBytes", async () => { /* maxBytes: 10 → /exceeds 10 bytes/ */ });
```

- [ ] **Step 4: Jalankan.** `npx vitest run scripts/models` → FAIL, modul belum ada.
- [ ] **Step 5: Implementasikan `lib.mjs`.** Urutan per part: `STLLoader` → `toWorld` → kurangi pivot → weld → simplify (jatah segitiga dibagi sebanding jumlah awal) → normal dengan sudut lipatan 35° (`toCreasedNormals`) → weld lagi. Setelah itu kompresi `EXT_meshopt_compression`. Satu material glTF per nama.
- [ ] **Step 6: Implementasikan `convert.mjs`.** Baca `design/3d-builds/<nama>/manifest.json` dan `stl/`, tulis `public/models/<nama>.glb`, cetak jumlah segitiga dan ukuran. Nama yang tidak ada: pesan jelas dan exit 1.
- [ ] **Step 7: Jalankan lagi.** `npx vitest run scripts/models` → PASS. `npm run lint` → bersih.
- [ ] **Step 8: Commit.** `feat(models): convert 3D Builds STL parts to compact GLB`

---

### Task 2: Model sepeda dan gerbang di 3D Builds

**Files:**
- Create: `design/3d-builds/bike/{manifest.json,source/,stl/}`, `design/3d-builds/main-gate/{manifest.json,source/,stl/}`, `public/models/bike.glb`, `public/models/main-gate.glb`
- Test: `scripts/models/assets.test.ts`

**Interfaces:**
- Consumes: `buildGlb`, format manifest dari Task 1.
- Produces: GLB dengan node dan pivot berikut (satuan dunia, relatif ke titik asal model di tanah).

| Model | Node | Parent | Pivot |
|---|---|---|---|
| bike | `frame` | – | 0, 0, 0 |
| bike | `fork` | – | 0, 0, 0.5 |
| bike | `wheel_front` | `fork` | 0, 0.46, 0.62 |
| bike | `wheel_rear` | – | 0, 0.46, −0.62 |
| bike | `crank` | – | 0, 0.48, 0 |
| main-gate | `frame` | – | 0, 0, 0 |
| main-gate | `door_left`, `door_right` | – | −6.5, 0, 0 dan 6.5, 0, 0 |
| main-gate | `gear_1` … `gear_4` | – | sesuai desain, sumbu putar Z |

Nama material: `paint_red`, `paint_cream`, `paint_green`, `paint_mustard`, `brass`, `steel`, `wood`, `rubber`.

- [ ] **Step 1: Buat artifact "Sepeda Bengkel"** dari type 3D Builds, dan ikuti petunjuk type-nya. Dimensi wajib agar pengendara pas: radius roda 460 mm, poros roda ±620 mm dari engkol, engkol setinggi 480 mm dengan panjang 170 mm, sadel setinggi 1120 mm dan 300 mm di belakang engkol, setang setinggi 1300 mm dan selebar 640 mm. Yang harus terlihat: jari-jari, rantai dan gir, rem, pedal, lampu depan, bel, keranjang atau rak kayu, baut di sambungan. Engkol dan pedal satu node; sepeda ini konsep, bukan untuk dicetak.
- [ ] **Step 2: Buat artifact "Gerbang Utama".** Bukaan 13 m, tinggi sekitar 9 m, dua daun pintu berengsel di tepi, empat roda gigi yang tampak menggerakkan pintu, dan bidang papan nama 10,5 × 2 m di atas. Roda gigi yang bersentuhan harus punya modul gigi yang sama.
- [ ] **Step 3: Ekspor.** Lihat opsi ekspor di `--help options` pada perkakas type. Ekspor tiap part sebagai STL pada posisi terpasang ke `stl/`, dan salin file sumber `project/` ke `source/`. Kalau STL per part tidak tersedia, ekspor 3MF lalu pisahkan menurut nama part.
- [ ] **Step 4: Tulis test yang gagal,** berlaku untuk kedua GLB di `public/models/`.

```ts
test.each(MODELS)("$name matches its contract", async ({ name, nodes, minSize, maxSize }) => {
  // semua node di tabel ada, dengan pivot dalam toleransi 5 mm
  // segitiga <= 25_000 dan ukuran file <= 400 * 1024
  // kotak batas: bike panjang 1.9–2.3, tinggi 1.2–1.6; gate lebar 14–19, tinggi 8–12
  // titik terendah y antara -0.02 dan 0.02
  // setiap nama material termasuk delapan nama di atas
});
```

- [ ] **Step 5: Jalankan.** `npx vitest run scripts/models/assets` → FAIL, file belum ada.
- [ ] **Step 6: Tulis manifest lalu konversi.** `npm run models bike` dan `npm run models main-gate`.
- [ ] **Step 7: Jalankan lagi** → PASS.
- [ ] **Step 8: Titik keputusan.** Kalau anggaran tidak tercapai setelah dua kali perbaikan, atau bentuknya rusak setelah disederhanakan, hentikan task ini. Laporkan ke Miftahul dengan gambar, lalu tawarkan jalur cadangan di spec bagian 5: model dari kode dengan nama node yang sama.
- [ ] **Step 9: Commit.** `feat(models): workshop bike and main gate from 3D Builds`

---

### Task 3: Kurva jalan dan medan

**Files:**
- Create: `src/world/workshop/road.ts`, `src/world/workshop/terrain.ts`
- Test: `src/world/workshop/road.test.ts`, `src/world/workshop/terrain.test.ts`

**Interfaces:**
- Produces:

```ts
export interface Vec3 { x: number; y: number; z: number }
export interface RoadPath { samples: { pos: Vec3; s: number }[]; length: number }
export interface RoadHit { s: number; pos: Vec3; tan: { x: number; z: number }; lateral: number; grade: number }
export function createRoad(points: readonly Vec3[], step?: number): RoadPath;      // Catmull-Rom centripetal, step 1
export function nearestOnRoad(road: RoadPath, x: number, z: number): RoadHit;      // lateral bertanda, + = kiri arah jalan
export const ROAD_WIDTH_HALF = 6;
export const BLEND = 14;
export function heightAt(road: RoadPath, x: number, z: number): number;
```

- `grade` = perubahan y per jarak horizontal searah kurva.
- `heightAt`: sama dengan tinggi jalan bila `|lateral| ≤ 6`, lalu turun secara smoothstep ke 0 sepanjang `BLEND`.

- [ ] **Step 1: Tulis test yang gagal.**

```ts
test("passes through every control point", () => { /* jarak ke sampel terdekat < 0.6 */ });
test("nearestOnRoad gives signed lateral", () => {
  const r = createRoad([{ x: 0, y: 0, z: 0 }, { x: 0, y: 0, z: 50 }, { x: 0, y: 0, z: 100 }]);
  expect(nearestOnRoad(r, 3, 40).lateral).toBeCloseTo(3, 1);
  expect(nearestOnRoad(r, -3, 40).lateral).toBeCloseTo(-3, 1);
});
test("projects between samples, so height has no steps", () => {
  // jalan naik 10%: heightAt tiap 0.05 unit, selisih berurutan <= 0.006
});
test("grade is positive uphill and follows the direction of the path", () => {});
test("ground meets the road edge and reaches 0 past the blend", () => {
  // jalan datar y = 5: heightAt(5.9) = 5, heightAt(6 + 14 + 1) = 0, dan lompatan per 0.1 unit < 0.12
});
```

- [ ] **Step 2: Jalankan.** `npx vitest run src/world/workshop` → FAIL.
- [ ] **Step 3: Implementasikan.** `nearestOnRoad` memproyeksikan titik ke ruas antar-sampel, bukan memilih sampel terdekat, supaya ketinggian halus.
- [ ] **Step 4: Jalankan lagi** → PASS.
- [ ] **Step 5: Commit.** `feat(workshop): curved road with elevation and blended terrain`

---

### Task 4: Bersepeda di tanjakan

**Files:**
- Modify: `src/world/bike.ts` (parameter keempat pada `stepBike`)
- Create: `src/world/workshop/slice.ts`
- Test: `src/world/bike.test.ts` (tambahan), `src/world/workshop/slice.test.ts`

**Interfaces:**
- Consumes: Task 3; `resolveCollisions` dari `src/world/collision.ts`.
- Produces:

```ts
// bike.ts: power mengalikan cap DAN akselerasi gas; default 1 = perilaku lama persis
export function stepBike(s: BikeState, input: BikeInput, rawDt: number, power?: number): BikeState;

// slice.ts
export const SLICE_POINTS: readonly Vec3[];
export const SLICE_START = { x: 0, z: 0, heading: 0 };
export const SLICE_GATE = { x: 0, z: 20 };
export interface SliceState { bike: BikeState; y: number; pitch: number; gateOpen: number }
export const gradePower = (g: number) => (g > 0 ? 1 - 1.8 * Math.min(g, 0.1) : 1 + 1.3 * Math.min(-g, 0.1));
export function createSlice(): { road: RoadPath; state: SliceState };
export function stepSlice(road: RoadPath, s: SliceState, input: BikeInput, rawDt: number): SliceState;
```

- Titik jalan (x, y, z): (0, 0, −12), (0, 0, 20), (8, 0.8, 48), (26, 2.6, 72), (50, 4.6, 88), (78, 6, 96), (108, 6, 100).
- `grade` yang dipakai sepeda = `grade` jalan × cosinus antara arah sepeda dan arah jalan. Jadi berbalik arah berarti menurun.
- `pitch` = −atan(grade sepeda), dihaluskan 8/detik. `y` = `heightAt`.
- Batas: `|lateral| ≤ 14` dan `s` antara 2 dan `length − 2`. Melewati batas: posisi dikembalikan ke batas dan `v` dikali 0,35.
- Di luar jalan (`|lateral| > 6`): `power` dikali 0,6.
- Pilar gerbang: lingkaran radius 0,9 di x = ±7,2, z = 20.
- `gateOpen`: target 1 bila jarak ke gerbang ≤ 16, target 0 bila ≥ 26, di antaranya tetap; bergerak 1,2/detik.

- [ ] **Step 1: Tulis test yang gagal.**

```ts
// bike.test.ts
test("power defaults to 1 and leaves the flat ride unchanged", () => { /* 600 langkah: hasil dengan dan tanpa argumen identik */ });

// slice.test.ts — cruise(power): laju setelah 40 detik gas
test("a 10% climb costs at most 20% of top speed, and never stalls", () => {
  const ratio = cruise(gradePower(0.1)) / cruise(1);
  expect(ratio).toBeGreaterThanOrEqual(0.8);
  expect(ratio).toBeLessThan(0.9);
});
test("a 10% descent adds at most 15%", () => { /* rasio antara 1.05 dan 1.15 */ });
test("no part of the road is steeper than 10%", () => { /* setiap sampel |grade| <= 0.1 */ });
test("riding along the road reaches the top", () => { /* autopilot mengikuti tan: y akhir > 5.5 dalam 30 detik */ });
test("parked on the climb without input, the bike stays put", () => { /* 5 detik: pergeseran < 0.01 */ });
test("a 30 second frame gap moves the bike less than 2 units and keeps it on the ground", () => {});
test("holding gas against either end or side stays inside without jitter", () => {
  // 10 detik ke tiap batas: selalu di dalam batas, dan 60 langkah terakhir bergeser < 0.6 per langkah
});
test("turning around on the climb counts as downhill", () => { /* pitch berlawanan tanda */ });
test("the gate opens on approach and closes after leaving", () => {});
test("the gate posts block the bike", () => {});
```

- [ ] **Step 2: Jalankan** `npx vitest run src/world` → test baru FAIL.
- [ ] **Step 3: Implementasikan.** `dt` dibatasi 1/30 seperti `stepWorld`.
- [ ] **Step 4: Jalankan lagi** → PASS, termasuk seluruh test Kota Neon.
- [ ] **Step 5: Commit.** `feat(workshop): ride simulation with climbs, descents and soft bounds`

---

### Task 5: Halaman pratinjau, tanah, dan cahaya siang

**Files:**
- Create: `src/app/(world)/bengkel/page.tsx`, dan di `src/components/workshop/`: `materials.ts`, `WorkshopCanvas.tsx`, `WorkshopPreview.tsx`, `Ground.tsx`, `Scenery.tsx`, `Daylight.tsx`, `FollowCamera.tsx`
- Modify: `src/content/ui.ts` (`world.workshop` dalam EN dan ID)
- Test: `src/components/workshop/WorkshopPreview.test.tsx`, `src/components/workshop/materials.test.ts`

**Interfaces:**
- Consumes: `createSlice`, `stepSlice`, `heightAt`, `useKeyboardInput`, `TouchControls`, `WorldErrorBoundary`, `useWebGLSupport`.
- Produces:

```ts
export type MaterialName = "paint_red" | "paint_cream" | "paint_green" | "paint_mustard" | "brass" | "steel" | "wood" | "rubber";
export const PALETTE: Record<MaterialName, { color: number; metalness: number; roughness: number }>;
export function workshopMaterial(name: string): MeshStandardMaterial;   // instance dipakai bersama; nama asing → paint_cream
export interface SliceRef { road: RoadPath; state: SliceState }         // ref mutable yang dioper ke renderer sebagai prop `slice`
```

Teks UI:

| Kunci | EN | ID |
|---|---|---|
| `title` | Workshop preview | Pratinjau bengkel |
| `start` | Start riding | Mulai bersepeda |
| `noWebgl` | This device can't show the 3D preview. | Perangkat ini tidak bisa menampilkan pratinjau 3D. |
| `failed` | The preview couldn't load. | Pratinjau gagal dimuat. |
| `retry` | Try again | Coba lagi |

- [ ] **Step 1: Tulis test yang gagal.** `WorkshopCanvas` di-mock.

```tsx
test("mounts the canvas only after Start", async () => {});
test("without WebGL shows the message and no Start button", () => {});
test("a failed canvas offers Try again, which remounts it", async () => {});
test("unknown material names fall back to cream", () => {
  expect(workshopMaterial("???")).toBe(workshopMaterial("paint_cream"));
});
```

- [ ] **Step 2: Jalankan** `npx vitest run src/components/workshop` → FAIL.
- [ ] **Step 3: Implementasikan halaman.** Metadata `robots: { index: false, follow: false }`, tidak masuk sitemap, dan tidak ditautkan dari halaman lain. Kanvas lewat `next/dynamic` dengan `ssr: false`. Input memakai `getRuntime().input`, karena `TouchControls` menulis ke sana. Tier awal: `pointer: coarse` → `low`, selain itu `high`, lalu `PerformanceMonitor` menurunkannya.
- [ ] **Step 4: Implementasikan adegan.**
  - `Ground`: mesh medan dari `heightAt`, jalan paving krem dengan tepi kayu, rumput hangat.
  - `Scenery`: satu bangunan bengkel dengan pintu, jendela, cerobong, dan atap; pagar; sekitar 12 pohon; tumpukan peti dan pipa. Semua berpijak pada `heightAt` dan digabung per bahan.
  - `Daylight`: langit gradien biru muda ke krem, cahaya matahari hangat dari samping, dan `Environment` drei berisi `Lightformer` lokal dengan `frames={1}`. Jangan memakai `preset`, karena mengunduh dari CDN. Tier `high`: shadow map 2048 yang mengikuti sepeda.
  - `FollowCamera`: perilaku `CameraRig` ditambah `y` sepeda, dengan tinggi kamera minimal `heightAt + 1.2`. Tanpa getaran.
  - Tone mapping ACES, tanpa bloom.
- [ ] **Step 5: Hook uji.** Dengan syarat yang sama seperti `Simulation.tsx` (bukan production, atau `NEXT_PUBLIC_E2E=1`), pasang `window.__workshop = { tp(x, z, heading), state() }` dan hapus saat unmount. `?stats` pada URL menampilkan fps rata-rata per detik, draw call, segitiga, dan tier.
- [ ] **Step 6: Jalankan lagi** → PASS. `npm run lint` bersih.
- [ ] **Step 7: Lihat hasilnya.** Jalankan dev server, buka `/bengkel`, ambil screenshot di awal, tanjakan, dan puncak. Perbaiki yang terlihat salah.
- [ ] **Step 8: Commit.** `feat(workshop): daylight preview page with ground and scenery`

---

### Task 6: Sepeda dan pengendara

**Files:**
- Create: `src/components/workshop/useModel.ts`, `Rider.ts`, `WorkshopBike.tsx`
- Test: `src/components/workshop/Rider.test.ts`, `src/components/workshop/WorkshopBike.test.tsx`

**Interfaces:**
- Consumes: `/models/bike.glb` dengan node dari Task 2, `workshopMaterial`, `SliceRef`.
- Produces:

```ts
export function useModel(url: string): Group;   // salinan adegan: material diganti menurut nama, castShadow/receiveShadow aktif
export function legPose(crank: number, side: -1 | 1): { hip: Vector3; knee: Vector3; pedal: Vector3 };
export function createRider(): { group: Group; pose(crank: number, v: number, gas: boolean): void };
```

- Pedal: tinggi 0,48 dan radius 0,17. Pinggul: (±0,13; 1,2; −0,26). Panjang paha dan betis masing-masing 0,56.

- [ ] **Step 1: Tulis test yang gagal.**

```ts
test("the knee bends forward and both leg halves keep their length", () => {
  // 32 sudut engkol, dua sisi: |hip-knee| dan |knee-pedal| = 0.56 ± 0.005; knee.z > titik tengah hip-pedal
});
test("the pedals are opposite each other", () => {});
test("a model that fails to load leaves a rideable stand-in", async () => {
  // useModel di-mock agar melempar: fallback createBikeModel() dirender, onError dunia tidak terpanggil
});
```

- [ ] **Step 2: Jalankan** → FAIL.
- [ ] **Step 3: Implementasikan.**
  - Pengendara dari kode: badan, lengan, tangan, sepatu, helm, dan ransel dengan bentuk membulat (`CapsuleGeometry`, `LatheGeometry`), bukan silinder polos.
  - Pose sepeda: posisi `(x, y, z)`; rotasi urutan `YXZ` dengan `heading`, `pitch`, `lean`; garpu `steer × 0.35`; roda berputar `v·dt / 0.46`; `crank.rotation.x` searah pedal pada `legPose`.
  - Pengganti saat GLB gagal: `createBikeModel()` yang sudah ada, lewat error boundary lokal di sekitar sepeda.
  - Tier `low`: bayangan lingkaran lembut di bawah sepeda.
- [ ] **Step 4: Jalankan lagi** → PASS.
- [ ] **Step 5: Lihat hasilnya.** Screenshot dari belakang, samping, dan saat menikung di tanjakan. Periksa kaki menempel di pedal, tangan di setang, dan roda di tanah.
- [ ] **Step 6: Commit.** `feat(workshop): detailed bike with an articulated rider`

---

### Task 7: Gerbang Utama

**Files:**
- Create: `src/components/workshop/MainGate.tsx`, `src/world/workshop/gate-motion.ts`
- Modify: `src/components/workshop/WorkshopCanvas.tsx`
- Test: `src/world/workshop/gate-motion.test.ts`

**Interfaces:**
- Consumes: `/models/main-gate.glb`, `SliceState.gateOpen`, `useModel`, `signTexture`.
- Produces: `gatePose(open: number, reduce: boolean): { door: number; gear: number }` dalam radian. `door` 0 sampai 1,75; `gear` = `door × 4`. Dengan `reduce`, `door` selalu 1,75 dan `gear` selalu 0.

- [ ] **Step 1: Tulis test yang gagal.**

```ts
test("doors and gears move together", () => {
  expect(gatePose(0, false)).toEqual({ door: 0, gear: 0 });
  expect(gatePose(1, false).door).toBeCloseTo(1.75);
  expect(gatePose(0.5, false).gear).toBeCloseTo(gatePose(0.5, false).door * 4);
});
test("reduced motion: open at once, gears still", () => {
  for (const o of [0, 0.4, 1]) expect(gatePose(o, true)).toEqual({ door: 1.75, gear: 0 });
});
```

- [ ] **Step 2: Jalankan** → FAIL. Implementasikan `gatePose`, jalankan lagi → PASS.
- [ ] **Step 3: Implementasikan `MainGate`.** Pintu kiri dan kanan membuka menjauhi pengendara. Gigi yang bersentuhan berputar berlawanan arah. Papan nama memakai `ui.world.gates.profile` dengan nomor `01`. GLB gagal: dua pilar dan balok sederhana, dengan tabrakan yang sama.
- [ ] **Step 4: Lihat hasilnya.** Screenshot saat tertutup, setengah terbuka, dan terbuka. Pintu tidak boleh menembus pengendara yang melaju kencang; bila menembus, perbesar jarak buka di `slice.ts` beserta test-nya.
- [ ] **Step 5: Commit.** `feat(workshop): main gate that opens with its gears`

---

### Task 8: Verifikasi dan penilaian

**Files:**
- Create: `e2e/workshop.spec.ts`

- [ ] **Step 1: Tulis E2E.**

```ts
test("the preview rides through the gate and climbs", async ({ page }) => {
  // /bengkel → Start riding → tahan KeyW; state().bike.z > 25 dalam 15 detik
  // tp ke tengah tanjakan mengikuti arah jalan, tahan KeyW: state().y bertambah
  // tidak ada pageerror; kedua GLB berstatus 200
});
test("a missing bike model still gives a rideable preview", async ({ page }) => {
  // page.route("**/models/bike.glb", (r) => r.abort()); bike.z tetap bertambah
});
test("phone: touch controls show and nothing scrolls sideways", async ({ page }) => {});
test("the preview is not indexed", async ({ request }) => { /* meta robots noindex; /bengkel tidak ada di sitemap.xml */ });
```

- [ ] **Step 2: Jalankan semuanya.** `npm run lint`, `npm run test`, `npm run build`, `npm run test:e2e` → semua lulus, termasuk test Kota Neon.
- [ ] **Step 3: Ukur kinerja.** Production build, `/bengkel?stats`, di browser dengan GPU asli, bukan SwiftShader. Catat fps, draw call, segitiga, dan ukuran unduhan model. Untuk HP, minta Miftahul membuka alamat jaringan lokal di HP-nya dan membacakan angkanya. Jangan melaporkan angka HP yang belum diukur.
- [ ] **Step 4: Commit.** `test(workshop): e2e for the stage 1 preview`
- [ ] **Step 5: Serahkan untuk dinilai.** Berikan cara membukanya, screenshot sebelum dan sesudah, angka kinerja, dan kekurangan yang diketahui. Tanyakan: lanjut dengan gaya ini, ubah gayanya, atau pindah ke model dari kode. **Berhenti di sini.** Tahap 2 baru direncanakan setelah ada jawaban.
