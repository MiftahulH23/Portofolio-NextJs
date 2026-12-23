# Kampung Bengkel, tahap 3: obrolan warga

> **For agentic workers:** REQUIRED SUB-SKILL: superpowers:executing-plans, in this session, task by task. Steps use checkbox (`- [ ]`) syntax.

**Status:** waiting for Miftahul's approval
**Goal:** Five residents tell one true thing each about the portfolio, with Enter or a tap.
**Architecture:** `talks.ts` holds, in pure TypeScript, who can be talked to, who is in reach, and the state of a conversation. The words live in `src/content/talks.ts`, in both languages, and name projects and jobs by their key in the portfolio content. `TalkPanel.tsx` shows the bubble; the scene draws the marks over their heads and the minimap their dots.
**Tech stack:** React Three Fiber, Vitest, Playwright. No new 3D Builds models.
**Spec:** docs/superpowers/specs/2026-12-23-kampung-bengkel-design.md §5.1, §5.2, §7–§10

## Who talks in this stage
| Who | Where | Button |
|---|---|---|
| Penjual es teh | Tea cart, village centre (is there) | Project `esteh-scm` |
| Petugas kebersihan | Village centre (new) | Project `lps` |
| Bapak di masjid (the imam) | Mosque yard (is there) | none |
| Mahasiswa | Beside area 5 (new; the student walking in the centre becomes an ordinary walker) | Project `sipresma` |
| Pegawai bank | Beside area 3 (new) | Card `experience` |

The rest come with their places: rice farmer, palm worker and the man at the guard post in stage 4, the police officer in stage 5.

## The words (Miftahul may change any of these)
**Penjual es teh** / Iced tea seller
1. Es tehnya, Kak! Sambil minum, saya cerita sedikit, ya. / Iced tea? Let me tell you something while you drink.
2. Miftahul pernah membuat sistem rantai pasok untuk Es Teh Indonesia: permintaan stok dari mitra, persediaan, sampai distribusinya. / Miftahul built a supply chain system for Es Teh Indonesia: stock requests from partners, inventory and distribution.
3. Itu proyek kuliah. Dibuat dengan React, Node.js, Express, dan MongoDB. / It was a college project, made with React, Node.js, Express and MongoDB.

**Petugas kebersihan** / Street cleaner
1. Kampung bersih itu butuh catatan yang rapi juga. / A clean village needs tidy records too.
2. Miftahul membuat aplikasi untuk lembaga pengelola sampah: data warga, iuran bulanan, dan catatan pengangkutan. / Miftahul made an app for waste management institutions: resident data, monthly fees and collection records.

**Bapak di masjid** / Man at the mosque
1. Assalamualaikum, selamat datang di kampung kami. / Assalamualaikum, welcome to our village.
2. Di danau ada enam lentera. Menangkan balapan, antar paket, dan selesaikan Alur Data untuk menyalakannya. / There are six lanterns on the lake. Win races, deliver parcels and solve Data Flow to light them.

**Mahasiswa** / Student
1. Miftahul lulusan Sistem Informasi, Politeknik Caltex Riau, IPK 3,80. / Miftahul graduated in Information Systems from Politeknik Caltex Riau, with a GPA of 3.80.
2. Setelah itu sempat jadi asisten praktikum di sana, membimbing mahasiswa di lab. / Afterwards came a time as a laboratory teaching assistant there, mentoring students.
3. SIPRESMA juga buatan Miftahul: sistem untuk mengelola dan mencatat prestasi mahasiswa. / SIPRESMA is Miftahul's work too: a system to manage and record student achievements.

**Pegawai bank** / Bank employee
1. Miftahul pernah magang sebagai web developer di Bank Riau Kepri Syariah, Februari sampai Juni 2024. / Miftahul was a web developer intern at Bank Riau Kepri Syariah, February to June 2024.
2. Di sana Miftahul membangun sistem absensi peserta pelatihan dari nol, dengan Laravel dan MySQL. / There Miftahul built an attendance system for training participants from scratch, with Laravel and MySQL.

## Global Constraints
- Facts only from `src/content`; no invented praise or testimonials. College projects are never described as in use by the company.
- Everything said is also in the cards and `/ringkas`.
- Enter has one meaning at any spot: nobody who talks stands within reach of a game's start.
- No talking during a race, a delivery or the puzzle; Space stays bell and wave, F stays off and on.
- All five are present in the light version too. Limits as before: ≤ 390k triangles, ≤ 195 draw calls, light ≤ 210k.
- Grown-up look, no cartoon: the mark over a head is a small lantern-gold speech sign, not a bouncing icon.
- Keyboard, touch and screen reader; contrast ≥ 4.5:1; with reduced motion the mark stands still.
- `public/Foto.jpeg` is never committed.

## Review Focus
- An area card is open when a conversation starts: the card closes, and the two never cover each other.
- The visitor rides away or starts a race in mid-sentence: the conversation closes by itself.
- Enter pressed quickly or held: one sentence per press.
- Two who talk within reach at once: the nearer one, without flicker.
- The project button: opens the project page without losing progress already saved.

## Task 1: who, where and what
**Files:** new `src/world/workshop/talks.ts`, `src/content/talks.ts` and their tests; `villagers.ts`, `village/people.ts`
**Produces:**
```ts
type TalkerId = "tea" | "cleaner" | "imam" | "student" | "banker"
interface Talk { who: string; lines: string[]; opens?: { project: string } | { card: AreaKey } }
talkerNear(villagers, visitor, speed): TalkerId | null   // within 3 units, slower than 2
stepTalk(talk, visitor, dt): { who: TalkerId; line: number } | null
```
- [ ] Tests, failing first: every talk has 1 to 3 lines in both languages, equal in number; every project and job named exists in the content; all five stand on free ground, off the road and the courses, reachable on foot and by bike, out of reach of every game's start; nearest wins without flicker; leaving 5 units closes
- [ ] The cleaner, the student and the bank employee get clothes and a place; commit

## Task 2: the conversation
**Files:** `ride-ref.ts`, new `TalkPanel.tsx` and test, `WorkshopCanvas.tsx`, `play-key.ts`, `ui.ts`
- [ ] Tests, failing first: Enter opens, goes on and closes after the last line; Escape and the close button close; race, delivery and puzzle end it; opening it closes the area card
- [ ] Bubble with name, sentence, "2/3" and at most one button; on a phone it sits above the controls and "Ngobrol" is a button; read out by a screen reader
- [ ] The resident faces the visitor and stays put while talking; commit

## Task 3: being found
**Files:** `village/Villagers.tsx`, `WorkshopMinimap.tsx`, tests
- [ ] A small sign over each of the five, gone while talking and during games; one draw call for all
- [ ] Dots on the minimap, unlike the flags and areas; those already talked to are quieter, for this visit only; commit

## Task 4: checks
- [ ] E2E: get off, walk, talk, open a card and a project from it, get on, start a race; the same by touch at phone size
- [ ] Photos of all five, desktop and phone; the same measurements as in stage 2, and a cause for any drop
- [ ] Whole suite, tsc, eslint, build, a review of the stage's diff; fixes test-first
- [ ] Report in Indonesian; Miftahul judges before stage 4
