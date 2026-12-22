"use client";

import { useMemo } from "react";
import { useFrame } from "@react-three/fiber";
import { CanvasTexture, type Group, MeshStandardMaterial, SRGBColorSpace } from "three";
import { useLanguage } from "@/context/LanguageContext";
import { usePrefersReducedMotion } from "@/hooks/usePrefersReducedMotion";
import { pad } from "@/lib/format";
import { gatePose, gearAngle } from "@/world/workshop/gate-motion";
import { GATE_POSTS, SLICE_GATE } from "@/world/workshop/slice";
import { canvasFonts, useFontsReady } from "../world/fonts";
import { fit } from "../world/painters/draw";
import { useDisposeOnChange } from "../world/useDisposeOnChange";
import { workshopMaterial } from "./materials";
import { ModelBoundary } from "./ModelBoundary";
import type { SliceRef } from "./slice-ref";
import { useModel } from "./useModel";

const URL = "/models/main-gate.glb";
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

function rig(model: Group) {
  const node = (name: string) => {
    const found = model.getObjectByName(name);
    if (!found) throw new Error(`gate model has no "${name}"`);
    return found;
  };
  const left = node("door_left"), right = node("door_right"), gears = GEARS.map(node);
  return (open: number, reduce: boolean) => {
    const { door, gear } = gatePose(open, reduce);
    left.rotation.y = -door;
    right.rotation.y = door;
    gears.forEach((g, i) => (g.rotation.z = gearAngle(i, gear)));
  };
}

function DetailedGate({ slice }: { slice: SliceRef }) {
  const reduce = usePrefersReducedMotion();
  const model = useModel(URL);
  const pose = useMemo(() => rig(model), [model]);
  useFrame(() => pose(slice.state.gateOpen, reduce));
  return <primitive object={model} />;
}

/** Stands where the real posts do, so it blocks the bike in the same places. */
function SimpleGate() {
  return (
    <>
      {GATE_POSTS.map((p) => (
        <mesh key={p.x} position={[p.x - SLICE_GATE.x, 4.4, 0]} material={workshopMaterial("paint_green")} castShadow>
          <boxGeometry args={[1.2, 8.8, 1.2]} />
        </mesh>
      ))}
      <mesh position={[0, 8.6, 0]} material={workshopMaterial("paint_red")} castShadow>
        <boxGeometry args={[15.6, 0.7, 0.8]} />
      </mesh>
    </>
  );
}

export function MainGate({ slice }: { slice: SliceRef }) {
  const { ui } = useLanguage();
  const fontsReady = useFontsReady();
  const name = ui.world.gates.profile;
  const board = useMemo(() => (fontsReady ? boardMaterial(pad(1), name, canvasFonts().display) : null), [fontsReady, name]);
  useDisposeOnChange(useMemo(() => (board ? [board] : null), [board]));
  return (
    <group position={[SLICE_GATE.x, 0, SLICE_GATE.z]}>
      <ModelBoundary standIn={<SimpleGate />}>
        <DetailedGate slice={slice} />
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
