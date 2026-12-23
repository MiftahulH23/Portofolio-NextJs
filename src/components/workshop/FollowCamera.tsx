"use client";

import { useEffect, useMemo, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { type PerspectiveCamera, Vector3 } from "three";
import { useLanguage } from "@/context/LanguageContext";
import { forward } from "@/world/bike";
import { playView } from "@/world/workshop/games/view";
import { rideHeight, WATER_LEVEL } from "@/world/workshop/island";
import { assemblyLine, lanternTower } from "@/world/workshop/machines";
import { cameraSpot, createOrbit, drag, type Orbit, roomBehind, settle } from "@/world/workshop/orbit";
import { cardLift } from "./card-lift";
import type { RideRef } from "./ride-ref";

const CLEARANCE = 1.2;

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
  const { content } = useLanguage();
  const playable = useMemo(() => ({ rings: lanternTower(content.skills).rings, line: assemblyLine(content.experience), projects: content.projects }), [content]);
  const close = useRef<ReturnType<typeof playView>>(null), show = useRef(0), first = useRef(true), lift = useRef(0);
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
    // While a machine is played from a standstill, the view moves up to it, unless the visitor turns it.
    const { held, yaw, tilt } = orbit.current, view = playView(ride.layout, playable, ride.referee, size.width < size.height);
    const wanted = view && Math.abs(b.v) < 2 && !held && Math.abs(yaw) + Math.abs(tilt) < 0.05;
    if (view) close.current = view;
    show.current += ((wanted ? 1 : 0) - show.current) * Math.min(1, dt * 3);
    if (close.current && show.current > 0.01) {
      const { eye, look: at } = close.current;
      want.current.lerp(aside.current.set(eye.x, eye.y, eye.z), show.current);
      look.current.lerp(aside.current.set(at.x, at.y, at.z), show.current);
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
