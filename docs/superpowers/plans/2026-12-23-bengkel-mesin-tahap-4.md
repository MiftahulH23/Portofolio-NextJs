# Tahap 4: Kereta Barang dan Robot Kurir

**Goal:** Four small cargo trains circle the island and six courier robots go up and down by the areas, without touching the games.
**Spec:** docs/superpowers/specs/2026-12-22-bengkel-mesin-design.md §3.4 (approved 2026-12-23: courier robots in place of wind-up robots)
**Architecture:** Pure rules in `src/world/workshop/traffic/`; `ride-ref.ts` moves them and makes them solid; `traffic/` renderers draw all of one kind at once; models from 3D Builds.

## Decisions
- Trains keep to the left lane of the loop, never the bridge, and pass a ramp on its free side. The wagons follow the track of the engine.
- A rider in the way: the train stops, rings after a moment, and goes round a rider who stays.
- During the race and the Post Run the trains stand on sidings beside the road. They are put there at the start, when the rider is moved as well.
- Robots keep to the verge on the right. They stop for the bike; the bell makes them turn their lantern to it and blink.
- The main gate opens for trains too.

## Tasks
- [x] 1. Rules for trains and robots
- [x] 2. ride-ref, sound
- [x] 3. Models from 3D Builds, renderers, distant versions
- [x] 4. e2e, photos, measurements within the budgets, commit
