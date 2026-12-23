# Balap Senja: rencana pengerjaan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Mengganti lima permainan mesin dengan satu balapan sepeda yang serius di `/bengkel`.

**Architecture:** Aturan balapan murni di `src/world/workshop/race/` (tanpa React dan three), dimajukan sekali per frame oleh `ride-ref.ts`. Tampilan 3D di `src/components/workshop/race/`, panel di `RacePanel.tsx`. Fisika bersama `src/world/bike.ts` tidak diubah; rem-belok dan lompatan ditambahkan di `src/world/workshop/ride.ts`.

**Tech Stack:** Next.js 16, React 19, three 0.180, react-three-fiber 9, Vitest, Playwright.

**Spec:** `docs/superpowers/specs/2026-12-22-bengkel-mesin-design.md` bagian 4.1

## Global Constraints

- `/`, `/ringkas`, Kota Neon, `src/world/store.ts`, `src/world/runtime.ts`, `src/world/bike.ts`, `src/components/hud/` tidak diubah.
- ≤380 ribu segitiga dan ≤180 draw call di tier tinggi, ≤210 ribu segitiga di tier rendah.
- Semua teks ada dalam bahasa Inggris dan Indonesia; hormati pengaturan "kurangi gerak".
- Tidak ada push atau merge tanpa izin Miftahul.

## Review Focus

- Rekor rusak atau penyimpanan ditolak: balapan tetap jalan tanpa bayangan.
- Gapura yang terlewat: tidak dihitung, panah tetap menunjuk ke sana.
- Tab ditinggal saat balapan: waktu tidak melompat dan sepeda tidak menembus apa pun.
- Balapan dihentikan atau diulang di udara: sepeda kembali berdiri di tanah.
- Kartu area tidak boleh terbuka saat balapan, tetapi kunjungannya tetap dihitung.

## Tasks

### Task 1: Hapus lima permainan lama
Hapus `src/world/workshop/games/`, `cues/`, `GamePanel.tsx`, kotak surat, teks `games.*`, dan cabang permainan di empat mesin dan kamera. `groundOf` pindah ke `layout.ts`, `TOWER_FOOT` ke `machines.ts`. Bel di dekat mesin kembali menyalakan `ride.show[area]`.
- [x] Tes gagal dulu: `ring(ride)` di dekat mesin menyalakan pertunjukannya, dan jauh dari mesin tidak.
- [x] Hapus, lalu semua tes, tsc, dan eslint lolos.

### Task 2: Fisika balap di `ride.ts`
`RideState` mendapat `air: number` (tinggi roda di atas pijakan) dan `rise: number` (laju tegak). `ramps.ts`: `RAMPS`, `rampHeight(x, z)`.
- [x] Tes gagal dulu: rem sambil belok memutar lebih tajam daripada belok saja; sepeda melompat dari ramp dan mendarat; di jalan biasa roda tidak pernah lepas.
- [x] Implementasi, tes lama tetap lolos.

### Task 3: Aturan balapan
`race/course.ts`: `COURSE` (garis start, gapura berurutan, garis akhir), `crosses(gate, from, to)`. `race/race.ts`: `createRace`, `startRace`, `stopRace`, `stepRace`, `medalOf`. `race/best.ts`: `createBest(storage)` dengan `load()` dan `save(run)`; `race/ghost.ts`: `record`, `ghostAt`.
- [x] Tes gagal dulu untuk: hitungan 3 detik, gapura berurutan, garis akhir, tenaga habis dan pulih, selisih waktu per gapura, medali, bayangan, penyimpanan rusak.
- [x] Pengendara otomatis menamatkan lintasan; batas medali ditetapkan dari hasilnya.

### Task 4: Tampilan, HUD, dan suara
Gapura lentera, garis start, ramp, bayangan, panah, panel balap, hitungan mundur, tombol sprint sentuh, tanda di minimap.
- [x] Tes HUD gagal dulu, lalu implementasi. Foto tiap gapura dan ramp, desktop dan ponsel.

### Task 5: Pemeriksaan akhir
- [x] E2E: mulai dari bel, hentikan, ulang, tamat, rekor tersimpan, tombol sentuh.
- [x] Main sungguhan sampai tamat, ukur fps di RTX 3050, semua tes, lint, build.
- [x] Commit, lalu **berhenti agar Miftahul bisa mencoba**.
