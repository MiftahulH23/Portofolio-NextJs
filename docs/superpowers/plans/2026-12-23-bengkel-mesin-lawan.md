# Lawan dan level di Balap Senja: rencana pengerjaan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Tiga pesepeda lawan dan tiga level di Balap Senja. Disetujui Miftahul 2026-12-23.

**Architecture:** `src/world/workshop/race/rivals.ts` menggerakkan lawan lewat `stepRide` dan `stepRace` yang sama dengan pemain. `settings.ts` menyimpan level, bayangan, dan posisi terbaik. Lawan digambar sebagai instance di `components/workshop/race/Rivals.tsx`.

**Spec:** `docs/superpowers/specs/2026-12-22-bengkel-mesin-design.md` bagian 4.1

## Global Constraints
- Lawan tidak boleh melanggar aturan pemain: tenaga, rumput, laju tertinggi.
- ≤380 ribu segitiga dan ≤180 draw call di tier tinggi, ≤210 ribu di tier rendah.

## Review Focus
- Pemain diam di garis start; lawan tetap harus bisa lewat dan finis.
- Pemain melewatkan gapura; posisinya tidak boleh naik.
- Penyimpanan rusak atau ditolak.

## Tasks
- [x] Task 1: aturan (lawan, posisi, senggolan, pengaturan) dengan tes gagal dulu.
- [x] Task 2: pilihan level, posisi di panel, hasil balapan, peta.
- [x] Task 3: model lawan, foto, ukuran fps, e2e, commit, lalu berhenti agar Miftahul bisa mencoba.
