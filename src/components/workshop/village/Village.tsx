"use client";

import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { type Camera, Color, Group, InstancedMesh, type Material, Matrix4, Mesh, Vector3 } from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { usePrefersReducedMotion } from "@/hooks/usePrefersReducedMotion";
import type { Tier } from "@/world/store";
import { groundHeight } from "@/world/workshop/island";
import type { Building } from "@/world/workshop/village";
import { stiltGround } from "@/world/workshop/villagers";
import { createYards } from "@/world/workshop/yards";
import { useDisposeOnChange } from "../../world/useDisposeOnChange";
import { Batch } from "../Batch";
import { fuse, nodeOf, onePiece } from "../instances";
import { workshopMaterial } from "../materials";
import { ModelBoundary } from "../ModelBoundary";
import type { RideRef } from "../ride-ref";
import { useModel } from "../useModel";
import { Paving } from "./Paving";
import { footings, hen, painted, PLAIN, plainHouse, washing } from "./stand-ins";

const FILES: Record<Building["kind"], { url: string; nodes: string[]; /** Metal of its own, for the gold on the domes. */ metal?: true }> = {
  mosque: { url: "/models/mosque.glb", nodes: ["mosque", "windows"], metal: true },
  stall: { url: "/models/food-stall.glb", nodes: ["stall", "lamp"] },
  teaCart: { url: "/models/tea-cart.glb", nodes: ["cart"] },
  guardPost: { url: "/models/guard-post.glb", nodes: ["post", "lamp"] },
  coffee: { url: "/models/food-stall.glb", nodes: ["stall", "lamp"] },
  truck: { url: "/models/palm-truck.glb", nodes: ["truck"] },
};

function Plain({ kind }: { kind: Building["kind"] }) {
  const m = useMemo(() => {
    const b = new Batch(12);
    PLAIN[kind](b);
    const geometry = b.build(), material = painted();
    return { geometry, material, all: [geometry, material] };
  }, [kind]);
  useDisposeOnChange(m.all);
  return <mesh geometry={m.geometry} material={m.material} castShadow receiveShadow />;
}

/** Panes and jars can't be made out from further away than this; beyond the second a small building is its plain version. */
const CLEAR = 45, WHOLE = 72;

function Fine({ kind }: { kind: Building["kind"] }) {
  const { url, nodes, metal } = FILES[kind], source = useModel(url);
  const m = useMemo(() => {
    const model = source.clone(true), panes: Mesh[] = [];
    // Clear glass stays by itself: painted in with the rest it would be solid.
    model.updateMatrixWorld(true);
    model.traverse((o) => void (o instanceof Mesh && (o.material as Material).name === "clear" && panes.push(o)));
    const glass = new Group();
    for (const p of panes) {
      const pane = new Mesh(p.geometry, workshopMaterial("clear"));
      pane.applyMatrix4(p.matrixWorld);
      glass.add(pane);
      p.removeFromParent();
    }
    if (metal) {
      const { model: whole, all } = fuse(model, nodes);
      return { whole, glass, all };
    }
    // Small things are one mesh, their little metal painted with the rest.
    const pieces = nodes.map((n) => onePiece(model, n).applyMatrix4(nodeOf(model, n).matrixWorld)), geometry = mergeGeometries(pieces), material = painted(), whole = new Mesh(geometry, material);
    pieces.forEach((p) => p.dispose());
    whole.castShadow = whole.receiveShadow = true;
    return { whole, glass, all: [geometry, material] };
  }, [source, nodes, metal]);
  useDisposeOnChange(m.all);
  const near = useRef<Group>(null), clear = useRef<Group>(null), far = useRef<Group>(null), at = useRef(new Vector3());
  useFrame(({ camera }) => {
    if (!near.current || !clear.current) return;
    const away = near.current.getWorldPosition(at.current).distanceTo(camera.position);
    clear.current.visible = away < CLEAR;
    if (!far.current) return;
    near.current.visible = away < WHOLE;
    far.current.visible = away >= WHOLE;
  });
  return (
    <>
      <group ref={near}><primitive object={m.whole} /></group>
      <group ref={clear}><primitive object={m.glass} /></group>
      {kind !== "mosque" && <group ref={far} visible={false}><Plain kind={kind} /></group>}
    </>
  );
}

function Buildings({ ride }: { ride: RideRef }) {
  return ride.layout.village.buildings.map(({ kind, x, z, turn }) => (
    <group key={kind} position={[x, groundHeight(ride.net, x, z) + 0.02, z]} rotation-y={turn}>
      <ModelBoundary standIn={<Plain kind={kind} />}><Fine kind={kind} /></ModelBoundary>
    </group>
  ));
}

/** Nearer than this a stilt house is the 3D model. */
const NEAR = { high: 34, low: 30 }, BEHIND = 14;
const WALLS = [0xffffff, 0xd9b58a, 0xa9c6b4, 0xe3c98d, 0xb9c7cf];

interface House { place: Matrix4; wall: Color }
const housesOf = ({ net, layout }: RideRef): House[] => layout.things.filter((t) => t.stilts).map((t, i) => {
  return { place: new Matrix4().makeRotationY(t.turn).scale(new Vector3(t.scale, t.scale, t.scale)).setPosition(t.x, stiltGround(net, t), t.z), wall: new Color(WALLS[i % WALLS.length]) };
});

/** Draws the houses between two distances from the camera, each with its own paint on the walls. */
function picker(houses: readonly House[], plain: InstancedMesh, walls: InstancedMesh | null, near: number, far: number) {
  const way = new Vector3(), at = new Vector3();
  return (camera: Camera) => {
    camera.getWorldDirection(way);
    let n = 0;
    for (const { place, wall } of houses) {
      const d = at.setFromMatrixPosition(place).sub(camera.position).length();
      if (d < near || d >= far || at.dot(way) < -BEHIND) continue;
      plain.setMatrixAt(n, place);
      walls?.setMatrixAt(n, place);
      walls?.setColorAt(n, wall);
      n++;
    }
    for (const mesh of [plain, walls]) if (mesh) {
      mesh.count = n;
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    }
  };
}

const instanced = (geometry: Batch | ConstructorParameters<typeof InstancedMesh>[0], material: Material, count: number, shadow = true) => {
  const mesh = new InstancedMesh(geometry instanceof Batch ? geometry.build() : geometry, material, count);
  mesh.frustumCulled = false;
  mesh.castShadow = shadow;
  mesh.receiveShadow = true;
  return mesh;
};

function PlainHouses({ houses, from: near = 0, to = Infinity }: { houses: House[]; from?: number; to?: number }) {
  const m = useMemo(() => {
    const b = new Batch(8);
    plainHouse(b);
    footings(b);
    const material = painted(), mesh = instanced(b, material, houses.length, near === 0);
    return { mesh, show: picker(houses, mesh, null, near, to), all: [mesh.geometry, material, mesh] };
  }, [houses, near, to]);
  useDisposeOnChange(m.all);
  useFrame(({ camera }) => m.show(camera));
  return <primitive object={m.mesh} />;
}

function FineHouses({ houses, to }: { houses: House[]; to: number }) {
  const source = useModel("/models/stilt-house.glb");
  const m = useMemo(() => {
    const model = source.clone(true);
    model.updateMatrixWorld(true);
    nodeOf(model, "house").attach(nodeOf(model, "window"));
    const material = painted(), under = new Batch();
    footings(under);
    const parts = [onePiece(model, "house"), under.build()], house = instanced(mergeGeometries(parts), material, houses.length), walls = instanced(onePiece(model, "walls"), material, houses.length, false);
    parts.forEach((p) => p.dispose());
    return { meshes: [house, walls], show: picker(houses, house, walls, 0, to), all: [material, house, house.geometry, walls, walls.geometry] };
  }, [source, houses, to]);
  useDisposeOnChange(m.all);
  useFrame(({ camera }) => m.show(camera));
  return m.meshes.map((mesh) => <primitive key={mesh.uuid} object={mesh} />);
}

/** Washing on the line, and hens that peck. */
function Yards({ ride }: { ride: RideRef }) {
  const still = usePrefersReducedMotion();
  const m = useMemo(() => {
    const { lines, hens } = createYards(ride.net, ride.layout), cloth = new Batch(), bird = new Batch(8), material = painted();
    lines.forEach((l, i) => washing(cloth.from({ at: [l.x, l.y, l.z], turn: [0, l.turn, 0] }), i));
    hen(bird);
    const washed = new Mesh(cloth.build(), material), flock = instanced(bird, material, hens.length, false);
    washed.castShadow = true;
    const at = new Matrix4(), nod = new Matrix4();
    const move = (t: number) => {
      hens.forEach((h, i) => {
        // Each looks about for a while, then pecks a few times.
        const beat = (t * 0.35 + i * 0.37) % 1, peck = beat < 0.45 ? Math.max(0, Math.sin(beat * 42)) * 0.75 : 0, look = Math.sin(t * 0.5 + i * 2) * 0.5;
        flock.setMatrixAt(i, at.makeRotationY(h.turn + look).multiply(nod.makeRotationX(peck)).setPosition(h.x, h.y, h.z));
      });
      flock.instanceMatrix.needsUpdate = true;
    };
    move(0);
    return { washed, flock, move, all: [material, washed.geometry, flock.geometry, flock] };
  }, [ride]);
  useDisposeOnChange(m.all);
  useFrame(({ clock }) => {
    if (!still) m.move(clock.elapsedTime);
  });
  return <><primitive object={m.washed} /><primitive object={m.flock} /></>;
}

/** The centre of the village, and the houses on posts around the island. */
export function Village({ ride, tier }: { ride: RideRef; tier: Tier }) {
  const houses = useMemo(() => housesOf(ride), [ride]), near = NEAR[tier];
  return (
    <>
      <Paving ride={ride} tier={tier} />
      <Buildings ride={ride} />
      <ModelBoundary standIn={<PlainHouses houses={houses} to={near} />}><FineHouses houses={houses} to={near} /></ModelBoundary>
      <PlainHouses houses={houses} from={near} />
      <Yards ride={ride} />
    </>
  );
}
