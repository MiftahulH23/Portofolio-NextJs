# Kampung Bengkel, tahap 4: sawah, kebun sawit, dan pos ronda

> **For agentic workers:** REQUIRED SUB-SKILL: superpowers:executing-plans, in this session, task by task. Steps use checkbox (`- [ ]`) syntax.

**Status:** Miftahul asked on 2026-12-23 to finish every remaining stage without waiting for approval
**Goal:** The south gets rice fields, the north-east an oil palm plantation, and the eastern junction a guard post with a coffee stall, each with somebody to talk to.
**Architecture:** `fields.ts` holds the plots and bunds as plain numbers; `island.ts` levels the land under them, `layout.ts` keeps other things out and gives the plots to the visitor as solid rectangles. Oil palms are things like the other trees. Guard post, coffee stall and truck are buildings of the village. `Fields.tsx` draws water, bunds and rice.
**Tech stack:** React Three Fiber, Vitest, Playwright, 3D Builds for `guard-post` and `palm-truck`; the coffee stall is the food stall's model.
**Spec:** docs/superpowers/specs/2026-12-23-kampung-bengkel-design.md §3, §5, §7–§10

## The words
**Petani padi** / Rice farmer (no button)
1. Menanam padi ada urutannya, Kak. Membuat aplikasi juga. / Growing rice goes step by step. So does making an app.
2. Miftahul mulai dari memahami kebutuhan dan penggunanya, lalu merancang data dan alurnya. / Miftahul starts by understanding the need and the people, then designs the data and the flow.
3. Setelah itu baru dibangun bertahap, diuji, dan diserahkan beserta dokumentasinya. / Only then comes building in short steps, testing, and handing over with documentation.

**Pekerja sawit** / Palm worker (card `experience`)
1. Miftahul orang Riau juga, seperti kami. / Miftahul is from Riau too, like us.
2. Sejak Oktober 2026 Miftahul bekerja sebagai Programmer di Politeknik Caltex Riau. / Since October 2026 Miftahul works as a Programmer at Politeknik Caltex Riau.

**Bapak di pos ronda** / Man at the guard post (card `contact`)
1. Mau menghubungi Miftahul? Ke Menara Pos saja. / Want to reach Miftahul? Go to the Post Tower.
2. Ikuti jalan ke selatan dari pos ini, menaranya di sebelah kanan. (side checked by a test) / Follow the road south from here; the tower is on the right.

## Global Constraints
- As in stages 2 and 3: facts only from `src/content`, Enter has one meaning at any spot, ≤ 390k triangles and ≤ 195 draw calls in full, ≤ 210k in the light version, models ≤ 3 MB.
- Nothing is added to the view before the mosque, which is at the limit already.
- Bunds can be walked and ridden; nobody gets into the water of a plot, and nobody gets stuck.
- 21 houses, all addresses, sidings, starts and robots keep working.

## Tasks
- [x] 1. `fields.ts`, level land, plots as solid rectangles; layout keeps out; tests first
- [x] 2. Oil palms in rows, clearing with truck and heap; guard post and coffee stall; tests first
- [x] 3. Six more residents, three of them talkers, one bending over the rice; words in both languages; tests first
- [x] 4. Drawing: water that mirrors the sky, bunds, rice in three ages, hut, scarecrow, palms, heap, buildings, map
- [x] 5. Trains carry palm fruit and sacks of rice
- [x] 6. Photos, numbers, whole suite; commit
