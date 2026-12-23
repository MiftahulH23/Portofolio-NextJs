# Tahap 6: Bengkel Mesin menjadi halaman utama

**Status:** approved 2026-12-23
**Goal:** The island replaces Kota Neon at `/`, with an opening screen, the controls every page needs, matching colours in `/ringkas`, and the final checks done.
**Spec:** docs/superpowers/specs/2026-12-22-bengkel-mesin-design.md §6–§9

## Decisions
- `/` shows the island. `/bengkel` redirects to `/`. All on this branch; production changes only when the branch is merged.
- The opening screen is rendered on the server: a dusk picture of the island, name, role, one summary, "Start riding" and a clear link to `/ringkas`, language switch, keys. With reduced motion or without WebGL `/ringkas` comes first.
- The 3D code and models load after Start; on desktop the code is fetched while the visitor reads.
- While riding: sound on/off, language, `/ringkas` link. On a phone they fold behind one button.
- `/ringkas` keeps its dark layout; its accents take the six area colours of the island and the lantern yellow in place of neon lime, each at 4.5:1 or more on its background.
- The light version gets back under 210k triangles.
- Kota Neon's code is removed in a commit of its own at the very end, so it can be brought back with one revert. Shared parts (bike, store, palette, audio, touch controls) stay.

## Review Focus
- Leaving for `/ringkas` and coming back: a fresh opening screen, no leftover sound or card.
- Language switched during a ride, a race and with a card open.
- Keyboard only: menu, cards, games; Enter on a focused menu button must not start a game.
- Slow or failed download after Start: a message and a way to try again, `/ringkas` always reachable.
- Old links to `/bengkel`; structured data, sitemap and preview picture of `/`.

## Tasks
- [x] 1. Opening screen with server-rendered content and a new picture (`Intro` test, e2e without JavaScript)
- [x] 2. Controls while riding: sound, language, compact version; phone menu (component tests, e2e)
- [x] 3. `/` shows the island, `/bengkel` redirects; metadata, sitemap, preview picture, README; `world.spec.ts` carried over
- [x] 4. Colours of `/ringkas` and case studies, with a contrast test over every pair used
- [x] 5. Accessibility: announcements, reduced motion, focus order, contrast in the HUD (test each)
- [x] 6. Light version within 210k triangles; photos of every area on desktop and phone; fps in both versions; Lighthouse mobile LCP of `/` ≤ 2.5 s
- [x] 7. Remove Kota Neon's code, picture and tests in one separate commit
- [ ] 8. Whole suite, one fresh review of the whole branch, fixes, final report with every ruling and open minor
