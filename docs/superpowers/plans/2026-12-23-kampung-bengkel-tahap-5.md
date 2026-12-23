# Kampung Bengkel, stage 5: motorbikes, cars and a traffic officer

**Goal:** the road has everyday traffic beside the cargo trains, and an unarmed traffic officer shows the way to the projects.

**Spec:** `docs/superpowers/specs/2026-12-23-kampung-bengkel-design.md` §6. Built without stopping for approval, as asked.

## Decisions

- Vehicles are trains without wagons: `Train` gets a `kind` (`train`, `scooter`, `car`) and `FORM[kind]` holds axle, width, length and speed. One queue on the left lane, so nobody can overlap.
- 3 scooters and 2 cars drive; the light version keeps 2 scooters and 1 car. They follow whoever is ahead at a distance.
- In the way: wait, one soft horn (a bell for a train), then go round. Never pushed.
- For a race or a delivery everybody stands on the verge, clear of the road, the bridge road and everything solid.
- Riders wear helmets. They are baked in one piece, seated, and drawn with their scooter.
- Four parked scooters in the village centre, beside the stall and the mosque.
- The officer (`police`): cap, vest, whistle; nothing on the belt. Stands on the verge at the western junction, gestures with both arms, and stops to talk. Ninth talker, no button.
  1. "Selamat sore! Mau melihat proyek-proyek Miftahul?" / "Good evening! Would you like to see Miftahul's projects?"
  2. "Lewat jembatan ini, lalu belok kiri. Hati-hati di jalan!" / "Cross this bridge, then turn left. Ride safely!"

## Tasks

- [x] 1. Kinds of traffic: tests, then `trains.ts`; horn
- [x] 2. Parked scooters and the officer: tests, then `village.ts`, `villagers.ts`, `talks.ts`, words
- [x] 3. Drawing: `Vehicles.tsx`, poses `scooterPose` and `directPose`, stand-ins
- [x] 4. Photos, numbers, whole suite, commit
