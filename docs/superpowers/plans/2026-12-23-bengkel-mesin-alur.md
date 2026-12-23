# Alur Data Implementation Plan

**Goal:** At the Skills tower, turn the pieces so data flows from Browser through Front-End and API to Database, in three levels.
**Spec:** docs/superpowers/specs/2026-12-22-bengkel-mesin-design.md §4.3 (approved 2026-12-23)
**Architecture:** Pure rules in `src/world/workshop/flow/`; `ride-ref.ts` holds whether it is open and how far the data gets; a DOM dialog `FlowPanel.tsx`; the tower lights its storeys.

## Decisions the spec leaves open
- Boards are drawn from a seed: a hidden way through all four stations in order, the other cells filled with pieces that lead astray.
- Data reaching a station out of order stops there.
- Levels: 6×5, 6×6 and 7×7; from the second on the way also crosses or passes itself. All open from the start; solving all three will light the lantern.
- No clock. First built without a move limit; the user asked for more challenge, so turns are limited (30%, 20%, 12% above the hidden way). "New puzzle" draws another board.
- Opening turns the bike to face the tower; the bike holds still while the dialog is open. Solving a level sets off the tower's show.

## Tasks
- [x] 1. Rules, boards, storage
- [x] 2. ride-ref, texts, dialog
- [x] 3. Lit storeys; e2e, photos, commit
