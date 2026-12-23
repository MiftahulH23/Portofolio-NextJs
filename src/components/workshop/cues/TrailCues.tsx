"use client";

import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { AdditiveBlending, CylinderGeometry, DoubleSide, Group, InstancedMesh, Matrix4, Mesh, MeshBasicMaterial, MeshStandardMaterial, RingGeometry, Vector3 } from "three";
import { usePrefersReducedMotion } from "@/hooks/usePrefersReducedMotion";
import { stateOf } from "@/world/workshop/games/game";
import { aimOf } from "@/world/workshop/games/trail";
import { rideHeight } from "@/world/workshop/island";
import { useDisposeOnChange } from "../../world/useDisposeOnChange";
import { Batch } from "../Batch";
import { type RideRef, stand } from "../ride-ref";

const GOLD = 0xffc23d, GREEN = 0x2f7d5b, CREAM = 0xefe3c8, BRASS = 0xdca63a, RED = 0xb8432f, PATINA = 0x5f9f8c, DARK = 0x3a3331, WHITE = 0xfff8ea;
const DOTS = 12, BEAM = 7;

/** Dots on the ground, a beam of light over the next goal, and an arrow above the rider that points to it. */
export function TrailCues({ ride }: { ride: RideRef }) {
  const still = usePrefersReducedMotion();
  const m = useMemo(() => {
    const bright = new MeshBasicMaterial({ color: GOLD, toneMapped: false, side: DoubleSide }), pale = new MeshBasicMaterial({ color: 0x2f6fa3, side: DoubleSide }), solid = new MeshStandardMaterial({ vertexColors: true, emissive: 0x5a1408, roughness: 0.5 });
    const light = new MeshBasicMaterial({ color: GOLD, transparent: true, opacity: 0.14, blending: AdditiveBlending, depthWrite: false, side: DoubleSide, toneMapped: false });
    const ring = new RingGeometry(0.55, 1, 28).rotateX(-Math.PI / 2), pillar = new CylinderGeometry(1, 1, BEAM, 24, 1, true).translate(0, BEAM / 2, 0);
    // Points along +Z.
    const pointer = new Batch().extrude(RED, [[0, 0.85], [0.7, 0], [0.28, 0], [0.28, -0.7], [-0.28, -0.7], [-0.28, 0], [-0.7, 0]], 0.2, [0, 0.1, 0], [Math.PI / 2, 0, 0]).build();
    const dots = new InstancedMesh(ring, pale, DOTS), next = new Mesh(ring, bright), beam = new Mesh(pillar, light), arrow = new Mesh(pointer, solid), group = new Group();
    dots.frustumCulled = false;
    arrow.rotation.order = "YXZ";
    group.add(dots, next, beam, arrow);
    const at = new Matrix4(), size = new Vector3();
    /** The dots after the next one. */
    const later = (stops: readonly { x: number; z: number; r: number }[], done: number, high: (x: number, z: number) => number) => {
      dots.count = Math.min(DOTS, Math.max(0, stops.length - done - 1));
      for (let i = 0; i < dots.count; i++) {
        const { x, z, r } = stops[done + 1 + i];
        dots.setMatrixAt(i, at.makeTranslation(x, high(x, z) + 0.08, z).scale(size.set(r * 0.75, 1, r * 0.75)));
      }
      dots.instanceMatrix.needsUpdate = true;
    };
    return { group, dots, next, beam, arrow, later, all: [bright, pale, solid, light, ring, pillar, pointer, dots] };
  }, []);
  useDisposeOnChange(m.all);
  const ref = useRef<Group>(null), drawn = useRef(-1);
  useFrame(({ clock }) => {
    if (!ref.current) return;
    const { referee, layout, net, state: { bike, y } } = ride, goal = aimOf(layout, referee, bike);
    ref.current.visible = goal !== null;
    if (!goal) return void (drawn.current = -1);
    const play = referee.play!, stops = play.game.stops, high = (x: number, z: number) => rideHeight(net, x, z), wide = stops?.[play.state.done]?.r ?? 1.6;
    if (drawn.current !== play.state.done) {
      drawn.current = play.state.done;
      m.later(stops ?? [], play.state.done, high);
    }
    const ground = high(goal.x, goal.z), pulse = still ? 1 : 1 + Math.sin(clock.elapsedTime * 5) * 0.08;
    m.next.position.set(goal.x, ground + 0.1, goal.z);
    m.next.scale.set(wide * pulse, 1, wide * pulse);
    m.beam.position.set(goal.x, ground, goal.z);
    m.beam.scale.set(wide * 0.8, 1, wide * 0.8);
    m.arrow.position.set(bike.x, y + 2.75, bike.z);
    m.arrow.rotation.set(-0.3, Math.atan2(goal.x - bike.x, goal.z - bike.z), 0);
  });
  return <group ref={ref} visible={false}><primitive object={m.group} /></group>;
}

/** The three letter boxes by the road, and the letter on its way in the rider's crate. */
export function Letters({ ride }: { ride: RideRef }) {
  const m = useMemo(() => {
    const b = new Batch();
    b.cylinder(CREAM, [0.4, 0.46, 0.22], [0, 0.11, 0], undefined, 8).box(GREEN, [0.16, 1.2, 0.16], [0, 0.8, 0]).box(GREEN, [0.7, 0.1, 0.1], [0, 1.28, 0]);
    b.box(RED, [0.84, 0.74, 0.62], [0, 1.72, 0]).box(CREAM, [0.6, 0.34, 0.03], [0, 1.62, 0.315]).box(DARK, [0.5, 0.06, 0.03], [0, 1.94, 0.315]).box(BRASS, [0.96, 0.07, 0.74], [0, 2.1, 0]);
    // A steep Malay roof with crossed ends.
    b.extrude(PATINA, [[-0.6, 0], [0.6, 0], [0.2, 0.28], [0, 0.72], [-0.2, 0.28]], 0.9, [0, 2.13, -0.45]);
    for (const z of [-0.45, 0.45]) for (const s of [-1, 1]) b.box(BRASS, [0.06, 0.42, 0.05], [s * 0.08, 2.92, z], [0, 0, -s * 0.4]);
    const boxes = new InstancedMesh(b.build(), new MeshStandardMaterial({ vertexColors: true, roughness: 0.55 }), ride.layout.letterBoxes.length), at = new Matrix4();
    ride.layout.letterBoxes.forEach(({ x, z, turn }, i) => boxes.setMatrixAt(i, at.makeRotationY(turn).setPosition(x, rideHeight(ride.net, x, z), z)));
    boxes.castShadow = true;
    const letter = new Mesh(new Batch().box(WHITE, [0.5, 0.34, 0.05], [0, 0, 0]).extrude(RED, [[-0.23, 0.16], [0.23, 0.16], [0, -0.04]], 0.08, [0, 0, -0.04]).build(), boxes.material);
    // Sticks out of the crate behind the saddle.
    letter.position.set(0, 1.22, -0.72);
    letter.rotation.x = -0.25;
    return { boxes, letter, all: [boxes.geometry, boxes.material as MeshStandardMaterial, boxes, letter.geometry] };
  }, [ride]);
  useDisposeOnChange(m.all);
  const bag = useRef<Group>(null);
  useFrame(() => {
    if (!bag.current) return;
    bag.current.visible = stateOf(ride.referee, "letters")?.carrying != null;
    if (bag.current.visible) stand(bag.current, ride);
  });
  return (
    <>
      <primitive object={m.boxes} />
      <group ref={bag} visible={false}><primitive object={m.letter} /></group>
    </>
  );
}
