import { InstancedMesh, type Scene, Vector3 } from "three";

/** The shadows are only drawn around the visitor, and a machine is a few steps wide. */
const REACH = 58;
const at = new Vector3();

/** Machines' moving parts are always handed to the renderer; from far off this spares it their shadows. */
export function restShadows(scene: Scene, visitor: { x: number; z: number }) {
  scene.traverse((o) => {
    if (!(o instanceof InstancedMesh) || o.parent === scene || !(o.castShadow || o.userData.casts)) return;
    o.userData.casts = true;
    at.setFromMatrixPosition(o.matrixWorld);
    // Some stand where their machine does, others only where their first copy is.
    const e = o.instanceMatrix.array, first = new Vector3(e[12], e[13], e[14]).applyMatrix4(o.matrixWorld);
    o.castShadow = Math.min(Math.hypot(at.x - visitor.x, at.z - visitor.z), Math.hypot(first.x - visitor.x, first.z - visitor.z)) < REACH;
  });
}
