# Enam Lentera Implementation Plan

**Goal:** Six lanterns on a pavilion in the lake light up from what the visitor achieves; with all six the island celebrates.
**Spec:** docs/superpowers/specs/2026-12-22-bengkel-mesin-design.md §4.4 (approved 2026-12-23)
**Architecture:** `src/world/workshop/lanterns.ts` derives the lanterns from what the games already store; `ride-ref.ts` notices new ones; `Pavilion.tsx` draws; `LanternPanel.tsx` lists.

## Decisions the spec leaves open
- Nothing new is stored: the lanterns follow from the three games' own records.
- The pavilion is built in code, not in 3D Builds: it is only seen from 50 m or more.
- A new lantern is announced for a few seconds. The celebration waits until the puzzle is closed; the bell on the bridge plays it again.

## Tasks
- [x] 1. Rules and ride-ref
- [x] 2. Panel, notice, minimap
- [x] 3. Pavilion and celebration; e2e, photos, measurements, commit
