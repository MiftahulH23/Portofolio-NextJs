# Kampung Bengkel, tahap 1: karakter utama dan jalan kaki

> **For agentic workers:** REQUIRED SUB-SKILL: superpowers:executing-plans, in this session, task by task. Steps use checkbox (`- [ ]`) syntax.

**Status:** done, approved by Miftahul 2026-12-23
**Goal:** The visitor plays a character that looks like Miftahul, rides as before, and can get off, walk, run and get back on.
**Architecture:** The bike stays in `ride.state`. A new `ride.walk` holds the walker, or `null` while riding; `visitor(ride)` tells where the visitor is, and everything that asked the bike for that asks it instead. Walking is pure TypeScript in `src/world/workshop/walk.ts`; the body is one model of separate parts, posed by one of three functions: standing, walking or running, riding.
**Tech stack:** 3D Builds → STL → `npm run models` → GLB; React Three Fiber; Vitest; Playwright.
**Spec:** docs/superpowers/specs/2026-12-23-kampung-bengkel-design.md §4, §7–§9

## Global Constraints
- The photo is a reference to look at. It is never committed, shown on the site, or uploaded to 3D Builds. The 3D Builds page stays private and has no name on it.
- Clothes: plain cream T-shirt, dark jeans, white sneakers, wristwatch, the backpack; helmet only on the bike.
- F gets off and on; Enter keeps its one meaning; Space is the bell on the bike and a wave on foot.
- Walking 2.2 units/s, running 5; no sprint energy.
- Character ≤ 8k triangles in the high version, ≤ 3k in the light one; all models together ≤ 3 MB. Densest spot ≤ 390k triangles and ≤ 195 draw calls, light ≤ 210k.
- Riding, races, deliveries and the puzzle feel and count exactly as before.
- Texts in English and Indonesian.

## Review Focus
- F pressed at speed, in the air, on the bridge, in the gate's doorway, against a wall or at the water: the walker always ends on free ground, or nothing happens.
- F pressed during a race, a delivery or the puzzle: nothing happens.
- Starting a race or a delivery on foot: the character is on the bike at the start, and the parked bike is not left behind.
- The bike parked on the road: trains go round it and never stand still for good.
- Keys or buttons held while getting on or off: nobody runs on by themselves.

## Task 1: the trial character (stops for Miftahul's judgement)
**Files:** `design/3d-builds/character/`, `scripts/models/`, `public/models/character.glb`, `src/components/workshop/materials.ts`, new `src/components/workshop/character/{body,poses}.ts` with tests

**Produces:** `createCharacter(model, { light }): { group, pose(p: Pose), helmet(on: boolean), dispose() }`; `standPose(t)`, `walkPose(phase, speed)`, `ridePose(crank, v, gas, steer)`, all returning `Pose`, the place and turn of each named part.

- [ ] Make the parts in 3D Builds: head with ears, nose, brows and eyes; hair; helmet; torso with T-shirt; upper arm with sleeve, forearm, hand, watch; thigh, shin, sneaker; backpack. Each limb's origin is its upper joint; clothing overlaps the joints.
- [ ] Export, convert, give each part its material (skin, hair, cream, denim, white rubber, leather)
- [ ] Test, failing first: every named part is in the model; triangles within both limits; arms and legs swing opposite each other in `walkPose`; the lower foot is on the ground (within 0.03) at every phase; feet reach the pedals and hands the grips in `ridePose` (within 0.03) for a whole turn of the crank
- [ ] Write the three poses, reusing `joint` and `legPose` from `Rider.ts`
- [ ] Photograph front, side, three-quarter, back, walking and riding, in the island's dusk light
- [ ] **Stop: Miftahul judges the likeness.** A head or body that does not convince is shaped in code instead, and shown again
- [ ] Commit

## Task 2: walking, as pure logic
**Files:** new `src/world/workshop/walk.ts` and test; `ride.ts` (the gate's step becomes its own function, shared by both)

**Produces:**
```ts
interface Walker { x: number; y: number; z: number; heading: number; v: number; phase: number }
stepWalk(net, obstacles, w: Walker, input: BikeInput, dt): Walker
spotBeside(net, obstacles, bike: BikeState): { x: number; z: number } | null   // where to step off
bikeSpotNear(net, obstacles, w: Walker): { x: number; z: number; heading: number } | null
stepGate(state, at, speed, hold, dt): { gateOpen: number; gateWanted: boolean }
```
- [ ] Tests, failing first: 2.2 and 5 units/s are reached and kept on slopes; turning on the spot works; backwards is slower than forwards; no step ends in water, in a solid or through the gate's shut doors, walking at random for ten minutes from 40 places; `spotBeside` is free at every 5 units of loop and bridge; 40 random places on land all have a `bikeSpotNear`
- [ ] Implement; run the whole suite; commit

## Task 3: getting off and on
**Files:** `ride-ref.ts`, new test cases in `ride-ref.test.ts`; readers of the visitor's place: `FollowCamera`, `WorkshopHud`, `WorkshopMinimap`, `Evening`, `Grove`, trains, robots, machines

**Consumes:** Task 2. **Produces:** `ride.walk: Walker | null`, `ride.wantsOff: boolean`, `visitor(ride): { x, y, z, heading, v }`, `mount(ride): "off" | "on" | "braking" | null`

- [ ] Tests, failing first: F at speed brakes, then gets off below 1 unit/s; gas pressed meanwhile cancels it; F within 3 units gets on where the bike stands, from further away the bike comes to the walker; the five cases of Review Focus; area cards, bell shows and offers follow the walker; the parked bike stops walkers and trains, and trains get round it
- [ ] Implement; `teleport`, `beginRace`, `beginCourier` and `beginFlow` put the visitor back on the bike; run the whole suite; commit

## Task 4: showing and steering it
**Files:** `WorkshopBike.tsx`, new `character/Character.tsx`, `FollowCamera.tsx`, `orbit.ts`, `useKeyboardInput.ts`, `WorkshopCanvas.tsx`, `TouchControls.tsx`, new `MountButton.tsx`, `WorkshopHud.tsx`, `Opening.tsx`, `src/content/ui.ts`

- [ ] The character replaces the coded rider; rivals keep theirs. A model that fails to load falls back to the coded rider, and on foot to a simple figure
- [ ] The parked bike leans on its stand; getting on and off is a short move (0.4 s), at once with reduced motion
- [ ] On foot the camera is 3.4 units back at shoulder height and moves over in half a second; dragging still shows the face
- [ ] F on the keyboard and one round button on phones, both saying "Turun" or "Naik" ("Get off", "Get on"); hidden during games; the speed plate goes while on foot; the opening screen names the key
- [ ] Space on foot: a wave (1.2 s); robots nearby greet as with the bell, the machine nearby still plays its show
- [ ] Component tests, failing first: button and key do the same; hidden in games; held keys are let go on the change; texts in both languages
- [ ] Commit

## Task 5: checks
- [ ] E2E: get off, walk, open an area's card on foot, get on, race; the same with touch buttons on a phone-sized screen
- [ ] Photos on desktop and phone size: standing, walking, running, waving, riding, parked bike, bridge, gate
- [ ] Triangles, draw calls and fps on the RTX 3050 in both versions, with nothing else running; above a limit, grass tufts and bushes far from the road go first
- [ ] Whole suite, tsc, eslint, build; one fresh review of this stage's diff; fixes test-first
- [ ] Report in Indonesian with every ruling and open minor; Miftahul judges before stage 2
