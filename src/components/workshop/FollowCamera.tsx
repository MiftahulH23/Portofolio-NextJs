"use client";

import { useEffect, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { type PerspectiveCamera, Vector3 } from "three";
import { forward } from "@/world/bike";
import { rideHeight, smoothstep, WATER_LEVEL } from "@/world/workshop/island";
import { cameraSpot, createOrbit, drag, type Orbit, roomBehind, settle, talkHeading } from "@/world/workshop/orbit";
import { cardLift } from "./card-lift";
import { type RideRef, visitor } from "./ride-ref";

const CLEARANCE = 1.2;
/** While the puzzle is open on a wide screen the view goes up and widens, so the whole tower is in it. */
/** On foot the camera comes down to the shoulders; it takes half a second to get there. */
const RIDE_VIEW = { distance: 6.4, up: 3, look: 1.2, ahead: 5 }, FOOT_VIEW = { distance: 3.4, up: 1.95, look: 1.4, ahead: 2.4 }, MOVES = 0.5;
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const TOWER_VIEW = { up: 3, wider: 8 };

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

/** Follows the bike, the slope of the road and the visitor's own drag, and never dips into the ground. */
export function FollowCamera({ ride }: { ride: RideRef }) {
  const camera = useThree((s) => s.camera) as PerspectiveCamera;
  const size = useThree((s) => s.size);
  const canvas = useThree((s) => s.gl).domElement;
  const orbit = useRef(createOrbit());
  useEffect(() => listenForDrag(canvas, orbit.current), [canvas]);
  const want = useRef(new Vector3()), look = useRef(new Vector3()), lookNow = useRef(new Vector3());
  const chat = useRef<{ who: string; heading: number } | null>(null);
  const first = useRef(true), lift = useRef(0), rush = useRef(0), foot = useRef(0);
  useFrame((_, raw) => {
    const dt = Math.min(raw, 1 / 30);
    const b = visitor(ride), { y } = b, pitch = ride.walk ? 0 : ride.state.pitch;
    foot.current = Math.min(1, Math.max(0, foot.current + ((ride.walk ? 1 : -1) * dt) / MOVES));
    const down = smoothstep(0, 1, foot.current), view = (k: keyof typeof RIDE_VIEW) => mix(RIDE_VIEW[k], FOOT_VIEW[k], down);
    const { talk } = ride;
    if (!talk) chat.current = null;
    else if (chat.current?.who !== talk.who) chat.current = { who: talk.who, heading: talkHeading(b, ride.villagers.find((p) => p.look === talk.who)!, ride.layout.tall) };
    const f = forward(chat.current?.heading ?? b.heading), v = Math.max(0, b.v), distance = view("distance") + v * 0.07, rise = -Math.sin(pitch);
    settle(orbit.current, dt, b.v);
    const tower = ride.flow !== null && size.width >= size.height ? TOWER_VIEW : { up: 0, wider: 0 };
    const { side, back, ahead } = cameraSpot(orbit.current, distance, view("ahead") + v * 0.2);
    const dx = f.z * side - f.x * back, dz = -f.z * back - f.x * side;
    const room = roomBehind(b, { x: b.x + dx, z: b.z + dz }, ride.layout.tall);
    want.current.set(b.x + dx * room, y + view("up") + v * 0.025 - rise * back * room + orbit.current.tilt * distance, b.z + dz * room);
    look.current.set(b.x + f.x * ahead, y + view("look") + tower.up + rise * ahead, b.z + f.z * ahead);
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
    rush.current += ((ride.sprinting ? 1 : 0) - rush.current) * Math.min(1, dt * 3);
    easeFov(camera, (size.width < size.height ? 74 : 62) + v * 0.38 + rush.current * 6 + tower.wider, dt);
  });
  return null;
}
