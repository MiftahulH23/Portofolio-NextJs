"use client";

import { useEffect, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { type PerspectiveCamera, Vector3 } from "three";
import { forward } from "@/world/bike";
import type { GameKey } from "@/world/workshop/games/game";
import { rideHeight, WATER_LEVEL } from "@/world/workshop/island";
import { cameraSpot, createOrbit, drag, type Orbit, roomBehind, settle } from "@/world/workshop/orbit";
import { cardLift } from "./card-lift";
import type { RideRef } from "./ride-ref";

const CLEARANCE = 1.2;
/** Games played with the bell alone, which need the machine in view. */
const FACED: ReadonlySet<GameKey> = new Set<GameKey>(["lanterns", "assembly", "sorting"]);

function easeFov(cam: PerspectiveCamera, fov: number, dt: number) {
  if (Math.abs(cam.fov - fov) <= 0.05) return;
  cam.fov += (fov - cam.fov) * Math.min(1, dt * 3);
  cam.updateProjectionMatrix();
}

/** One finger or the mouse turns the view; a second finger, as on the ride buttons, is left alone. */
function listenForDrag(el: HTMLElement, orbit: Orbit) {
  let pointer: number | null = null, x = 0, y = 0;
  const grab = (on: boolean) => {
    orbit.held = on;
    el.style.cursor = on ? "grabbing" : "grab";
  };
  const down = (e: PointerEvent) => {
    if (pointer !== null || e.button !== 0) return;
    pointer = e.pointerId;
    [x, y] = [e.clientX, e.clientY];
    el.setPointerCapture(e.pointerId);
    grab(true);
  };
  const move = (e: PointerEvent) => {
    if (e.pointerId !== pointer) return;
    drag(orbit, e.clientX - x, e.clientY - y);
    [x, y] = [e.clientX, e.clientY];
  };
  const up = (e: PointerEvent) => {
    if (e.pointerId !== pointer) return;
    pointer = null;
    grab(false);
  };
  el.style.touchAction = "none";
  grab(false);
  el.addEventListener("pointerdown", down);
  el.addEventListener("pointermove", move);
  el.addEventListener("pointerup", up);
  el.addEventListener("lostpointercapture", up);
  return () => {
    el.removeEventListener("pointerdown", down);
    el.removeEventListener("pointermove", move);
    el.removeEventListener("pointerup", up);
    el.removeEventListener("lostpointercapture", up);
  };
}

/** Follows like the city's camera, plus the slope of the road and the visitor's own drag, and never dips into the ground. */
export function FollowCamera({ ride }: { ride: RideRef }) {
  const camera = useThree((s) => s.camera) as PerspectiveCamera;
  const size = useThree((s) => s.size);
  const canvas = useThree((s) => s.gl).domElement;
  const orbit = useRef(createOrbit());
  useEffect(() => listenForDrag(canvas, orbit.current), [canvas]);
  const want = useRef(new Vector3()), look = useRef(new Vector3()), aside = useRef(new Vector3()), lookNow = useRef(new Vector3());
  const show = useRef(0), first = useRef(true), lift = useRef(0);
  useFrame((_, raw) => {
    const dt = Math.min(raw, 1 / 30);
    const { bike: b, y, pitch } = ride.state;
    const f = forward(b.heading), v = Math.max(0, b.v), distance = 6.4 + v * 0.07, rise = -Math.sin(pitch);
    settle(orbit.current, dt, b.v);
    const { side, back, ahead } = cameraSpot(orbit.current, distance, 5 + v * 0.2);
    const dx = f.z * side - f.x * back, dz = -f.z * back - f.x * side;
    const room = roomBehind(b, { x: b.x + dx, z: b.z + dz }, ride.layout.tall);
    want.current.set(b.x + dx * room, y + 3 + v * 0.025 - rise * back * room + orbit.current.tilt * distance, b.z + dz * room);
    look.current.set(b.x + f.x * ahead, y + 1.2 + rise * ahead, b.z + f.z * ahead);
    // While a machine is played from a standstill, the view swings round to have it behind the rider, unless the visitor turns it.
    const play = ride.referee.play?.game, { held, yaw, tilt } = orbit.current;
    const wanted = play && FACED.has(play.key) && Math.abs(b.v) < 2 && !held && Math.abs(yaw) + Math.abs(tilt) < 0.05;
    show.current += ((wanted ? 1 : 0) - show.current) * Math.min(1, dt * 3);
    if (play && show.current > 0.01) {
      const mx = play.home.x - b.x, mz = play.home.z - b.z, d = Math.hypot(mx, mz) || 1, k = show.current;
      const spot = { x: b.x - (mx / d) * distance, z: b.z - (mz / d) * distance }, free = roomBehind(b, spot, ride.layout.tall);
      want.current.lerp(aside.current.set(b.x + (spot.x - b.x) * free, y + 3, b.z + (spot.z - b.z) * free), k);
      look.current.lerp(aside.current.set(b.x + mx * 0.6, y + 3.4, b.z + mz * 0.6), k);
    }
    if (first.current || camera.position.distanceTo(want.current) > 40) {
      camera.position.copy(want.current);
      lookNow.current.copy(look.current);
      first.current = false;
    }
    camera.position.lerp(want.current, 1 - Math.exp(-dt * (orbit.current.held ? 14 : 5)));
    lookNow.current.lerp(look.current, 1 - Math.exp(-dt * 8));
    camera.position.setY(Math.max(camera.position.y, Math.max(WATER_LEVEL, rideHeight(ride.net, camera.position.x, camera.position.z)) + CLEARANCE));
    camera.lookAt(lookNow.current);
    lift.current += (cardLift.now - lift.current) * Math.min(1, dt * 6);
    if (lift.current > 0.001) camera.setViewOffset(size.width, size.height, 0, lift.current * size.height, size.width, size.height);
    else if (camera.view?.enabled) camera.clearViewOffset();
    easeFov(camera, (size.width < size.height ? 74 : 62) + v * 0.38, dt);
  });
  return null;
}
