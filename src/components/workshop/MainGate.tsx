"use client";

import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { CanvasTexture, type Group, MeshStandardMaterial, SRGBColorSpace } from "three";
import { useLanguage } from "@/context/LanguageContext";
import { usePrefersReducedMotion } from "@/hooks/usePrefersReducedMotion";
import { pad } from "@/lib/format";
import { gatePose, gearAngle } from "@/world/workshop/gate-motion";
import { MAIN_GATE } from "@/world/workshop/ride";
import { canvasFonts, useFontsReady } from "../world/fonts";
import { fit } from "../world/painters/draw";
import { useDisposeOnChange } from "../world/useDisposeOnChange";
import { workshopMaterial } from "./materials";
import { fuse } from "./instances";
import { ModelBoundary } from "./ModelBoundary";
import type { RideRef } from "./ride-ref";
import { useModel } from "./useModel";

const URL = "/models/main-gate.glb";
/** Beyond this the gate is a few pixels wide per gear, so its simple version will do. */
const DETAIL_REACH = 95;
const GEARS = ["gear_1", "gear_2", "gear_3", "gear_4"];

/** Painted lettering on the cream name board. */
function boardMaterial(number: string, name: string, family: string) {
  const cv = document.createElement("canvas");
  cv.width = 1536;
  cv.height = 288;
  const g = cv.getContext("2d")!;
  g.fillStyle = "#efe3c8";
  g.fillRect(0, 0, cv.width, cv.height);
  g.strokeStyle = "#2f7d5b";
  g.lineWidth = 8;
  g.strokeRect(22, 22, cv.width - 44, cv.height - 44);
  g.textBaseline = "middle";
  g.textAlign = "center";
  g.fillStyle = "#b8432f";
  g.beginPath();
  g.arc(190, 144, 88, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = "#fff5e0";
  fit(g, number, 130, 104, 800, family);
  g.fillText(number, 190, 150);
  g.fillStyle = "#2b2320";
  fit(g, name, 1080, 176, 800, family);
  g.fillText(name, 880, 154);
  const map = new CanvasTexture(cv);
  map.colorSpace = SRGBColorSpace;
  map.anisotropy = 8;
  const material = new MeshStandardMaterial({ map, roughness: 0.55 });
  return { material, dispose: () => (map.dispose(), material.dispose()) };
}

function rig(source: Group) {
  const { model, all } = fuse(source, ["frame", "door_left", "door_right", ...GEARS]);
  const node = (name: string) => {
    const found = model.getObjectByName(name);
    if (!found) throw new Error(`gate model has no "${name}"`);
    return found;
  };
  const left = node("door_left"), right = node("door_right"), gears = GEARS.map(node);
  const pose = (open: number, reduce: boolean) => {
    const { door, gear } = gatePose(open, reduce);
    left.rotation.y = -door;
    right.rotation.y = door;
    gears.forEach((g, i) => (g.rotation.z = gearAngle(i, gear)));
  };
  return { pose, model, all };
}

function DetailedGate({ ride }: { ride: RideRef }) {
  const reduce = usePrefersReducedMotion();
  const source = useModel(URL);
  const { pose, model, all } = useMemo(() => rig(source), [source]);
  useDisposeOnChange(all);
  const detailed = useRef<Group>(null), simple = useRef<Group>(null);
  useFrame(({ camera }) => {
    pose(ride.state.gateOpen, reduce);
    if (!detailed.current || !simple.current) return;
    const near = Math.hypot(camera.position.x - MAIN_GATE.x, camera.position.z - MAIN_GATE.z) < DETAIL_REACH;
    detailed.current.visible = near;
    simple.current.visible = !near;
  });
  return (
    <>
      <group ref={detailed}>
        <primitive object={model} />
      </group>
      <group ref={simple} visible={false}>
        <SimpleGate ride={ride} />
      </group>
    </>
  );
}

/** Stands where the real posts do, so it blocks the bike in the same places. */
function SimpleGate({ ride }: { ride: RideRef }) {
  const reduce = usePrefersReducedMotion();
  const doors = useRef<(Group | null)[]>([]);
  useFrame(() => {
    const { door } = gatePose(ride.state.gateOpen, reduce);
    doors.current.forEach((d, i) => d?.rotation?.set(0, i ? door : -door, 0));
  });
  return (
    <>
      <group>
        {[-1, 1].map((side, i) => (
          <group key={side} ref={(g) => void (doors.current[i] = g)} position={[side * 6.5, 0, 0]}>
            <mesh position={[-side * 3.2, 2.6, 0]} material={workshopMaterial("wood")} castShadow>
              <boxGeometry args={[6.4, 4.8, 0.2]} />
            </mesh>
          </group>
        ))}
      </group>
      {[-7.2, 7.2].map((x) => (
        <mesh key={x} position={[x, 4.4, 0]} material={workshopMaterial("paint_green")} castShadow>
          <boxGeometry args={[1.2, 8.8, 1.2]} />
        </mesh>
      ))}
      <mesh position={[0, 8.6, 0]} material={workshopMaterial("paint_red")} castShadow>
        <boxGeometry args={[15.6, 0.7, 0.8]} />
      </mesh>
    </>
  );
}

export function MainGate({ ride }: { ride: RideRef }) {
  const { ui } = useLanguage();
  const fontsReady = useFontsReady();
  const name = ui.world.gates.profile;
  const board = useMemo(() => (fontsReady ? boardMaterial(pad(1), name, canvasFonts().display) : null), [fontsReady, name]);
  useDisposeOnChange(useMemo(() => (board ? [board] : null), [board]));
  return (
    <group position={[MAIN_GATE.x, MAIN_GATE.y, MAIN_GATE.z]} rotation-y={MAIN_GATE.yaw}>
      <ModelBoundary standIn={<SimpleGate ride={ride} />}>
        <DetailedGate ride={ride} />
      </ModelBoundary>
      {board &&
        [0, Math.PI].map((turn) => (
          <group key={turn} rotation-y={turn}>
            <mesh position={[0, 9.86, 0.185]} material={board.material}>
              <planeGeometry args={[10.4, 1.95]} />
            </mesh>
          </group>
        ))}
    </group>
  );
}
