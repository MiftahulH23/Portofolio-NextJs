# Kampung Bengkel, tahap 2: pusat kampung

> **For agentic workers:** REQUIRED SUB-SKILL: superpowers:executing-plans, in this session, task by task. Steps use checkbox (`- [ ]`) syntax.

**Status:** approved by Miftahul 2026-12-23
**Goal:** The western bridge junction becomes a village centre with a mosque, a food stall, stilt houses, pavements and the first residents; the industrial decoration is gone.
**Architecture:** `village.ts` decides, in pure TypeScript, where the fixed buildings and pavements are; `createLayout` keeps those places free and scatters the rest around them. `villagers.ts` moves the residents along pavement paths. Buildings are 3D Builds models drawn as instances; residents share one light body built in code, posed by the walking and standing poses of stage 1 and drawn as one instanced mesh per body part.
**Tech stack:** 3D Builds → STL → `npm run models` → GLB; React Three Fiber; Vitest; Playwright.
**Spec:** docs/superpowers/specs/2026-12-23-kampung-bengkel-design.md §3, §5 (first part), §7–§10

## Global Constraints
- Machines, mills, games, lanterns, boards, robots and cargo trains stay as they are. Riding, races and deliveries feel and count exactly as before.
- All 21 houses stay, as addresses of the Post Run; each can still be reached.
- Mosque: dome and minaret, warm light, yard and place for ablution; no call to prayer, no game in its yard.
- Pavement about 1.8 units wide, only in the centre and near the six areas. Arches, lamps, robots and pavement never block each other.
- Residents never walk on the road. Realistic adult proportions, no cartoon look.
- High version ≤ 390k triangles and ≤ 195 draw calls at the densest spot, light ≤ 210k; all models ≤ 3 MB. Decoration goes out before anything comes in.
- A model that fails to load is replaced by a simple shape.
- Dates, names and texts of the portfolio are not touched; residents do not talk yet (stage 3).
- `public/Foto.jpeg` is never committed.

## Review Focus
- A resident meets the visitor, the parked bike or a robot on the pavement: they stop, and nobody is stuck for good.
- Getting off the bike next to the mosque, the stall or on a pavement: free ground, or nothing happens.
- A race or delivery passes through the centre: nobody and nothing new is in its way.
- The camera between the mosque and the stall: the visitor stays in view.
- A house address whose house is now a stilt house: the parcel ring lies in front of its stairs, on free ground.

## Task 1: making room
**Files:** `layout.ts`, `shapes.ts`, `Scenery.tsx`, their tests
- [ ] Measure triangles, draw calls and fps on the RTX 3050 at eight spots, both versions, including the spot by the skills tower that once read 47 fps on foot; keep the numbers in the plan
- [x] Tests, failing first: no `factory`, `crane` or `pipes` in the layout; 21 houses, all addresses reachable; the densest spot has fewer trees
- [x] Remove them with their shapes; commit

Measured on the RTX 3050, riding, before → after (thousand triangles; draw calls). Single readings of fps vary with what else the laptop does, so they are not compared here.

| Spot | High | Light |
|---|---|---|
| gate | 278 → 268; 126 → 126 | 112 → 101; 58 → 57 |
| centre | 262 → 243; 120 → 121 | 90 → 79; 53 → 50 |
| junction | 293 → 278; 136 → 136 | 108 → 97; 64 → 62 |
| bridge | 226 → 212; 109 → 111 | 73 → 67; 44 → 45 |
| skills | 247 → 227; 128 → 127 | 88 → 104; 53 → 72 |
| assembly | 252 → 237; 125 → 126 | 83 → 77; 54 → 54 |
| projects | 273 → 267; 125 → 123 | 98 → 93; 65 → 63 |
| post | 234 → 227; 114 → 114 | 80 → 82; 56 → 57 |

## Task 2: the map of the centre, as pure logic
**Files:** new `src/world/workshop/village.ts` and test; `layout.ts`
**Produces:**
```ts
interface Building { kind: "mosque" | "stall" | "teaCart"; x: number; z: number; turn: number; circles: Circle[] }
interface Pavement { points: { x: number; y: number; z: number }[]; width: number }
createVillage(net): { buildings: Building[]; pavements: Pavement[] }
```
- [x] Tests, failing first: the mosque stands on the lake side and is seen from the bridge; everything is off the road, the shore, the arches, the lamps, the robots' beats and the trains' sidings; every start of a game is out of the mosque's yard; pavements are walkable from end to end and never cross the road
- [x] Implement; lamps and houses give way to the centre; commit

## Task 3: the buildings
**Files:** `design/3d-builds/{mosque,food-stall,tea-cart,stilt-house}/`, `public/models/`, `scripts/models/assets.test.ts`, new `src/components/workshop/village/`
- [x] Shape the four in 3D Builds, on private pages without a name, then convert: mosque ≤ 9k triangles, stall ≤ 4k, tea cart ≤ 2k, stilt house ≤ 3k
- [x] Mosque: green and white, gold crown, carved Malay motifs on the eaves, lit windows; stall: tiled roof, benches, glass cupboard, hanging lamp; stilt house: wooden walls, stairs, porch, carved eaves
- [x] About half of the 21 houses become stilt houses, with laundry and a few chickens made in code
- [x] Pavement drawn as one strip that follows the ground; simple shapes stand in for missing models
- [ ] **Stop: Miftahul judges the centre without people**, from pictures and in the browser; commit

## Task 4: the first residents
**Files:** new `src/world/workshop/villagers.ts` and test; new `src/components/workshop/village/{villager,Villagers}.ts(x)`; `ride-ref.ts`
**Produces:**
```ts
interface Villager { x: number; y: number; z: number; heading: number; v: number; phase: number; look: LookId; does: "walk" | "stand" | "sit"; greet: number }
stepVillagers(villagers, visitor, others, dt): void
greetVillagers(villagers, visitor): void   // bell or wave
```
- [ ] Tests, failing first: ten minutes of walking never leaves the pavement or enters anything solid, nobody overlaps; they stop for the visitor and go on afterwards, also when the visitor stays; bell and wave turn heads nearby; during a race or delivery no one is on its course
- [ ] About ten residents: walkers, two at the stall, two in the mosque's yard, one on a porch, one at the tea cart; T-shirt, shirt, sarong and peci, headscarf; different heights and skin tones
- [ ] One body ≤ 1.5k triangles, a simpler one from 25 units, none beyond 90; ≤ 16 draw calls for everybody; fewer background residents in the light version
- [ ] A sitting pose, a greeting wave; with reduced motion they stand still and only turn their heads
- [ ] Residents are solid for the visitor, softly: nobody can be pushed or boxed in; commit

## Task 5: checks
- [ ] E2E: walk through the centre past a resident, race and delivery through it, a missing mosque model; phone size
- [ ] Photos of the centre from the bridge, the road and on foot, desktop and phone; the same eight measurements as in Task 1, and a cause for any drop
- [ ] Whole suite, tsc, eslint, build, a review of the stage's diff; fixes test-first
- [ ] Report in Indonesian; Miftahul judges before stage 3
