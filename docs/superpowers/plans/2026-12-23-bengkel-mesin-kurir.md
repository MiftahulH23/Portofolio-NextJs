# Kurir Pos Implementation Plan

**Goal:** Five parcels from the Post Tower to five houses before the time runs out, in any order.
**Spec:** docs/superpowers/specs/2026-12-22-bengkel-mesin-design.md §4.2 (approved 2026-12-23)
**Architecture:** Pure rules in `src/world/workshop/courier/`; `ride-ref.ts` steps them; panels in `CourierPanel.tsx`; drawing in `courier/Parcels.tsx`.

## Decisions the spec leaves open
- An address is a ring on the road's edge in front of a house, handed over by riding through it.
- The clock waits until the rider sets off, so the route can be planned on the map.
- The limit follows from the shortest tour over loop and bridge, so every draw is about as hard.
- Restart keeps the addresses; "New addresses" draws others.
- Same strength rules as the race. Kept per device: the most time left, and whether 15 s or more were left (second lantern).
- Starting also sets off the tower's letter show. Race and delivery never run together.

## Tasks
- [x] 1. Rules: addresses, distances over the road net, tour, limit, step, log; a computer rider shows it can be done
- [x] 2. ride-ref, texts, panels, keys, minimap
- [x] 3. Rings, shafts, parcels in the crate; e2e, photos, measurements, commit
