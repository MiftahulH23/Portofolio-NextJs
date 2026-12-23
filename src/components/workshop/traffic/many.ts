import { type BufferGeometry, type Camera, Euler, InstancedMesh, type Material, Matrix4, Quaternion, Vector3 } from "three";

const way = new Vector3(), at = new Vector3(), one = new Vector3(1, 1, 1), turned = new Quaternion(), euler = new Euler(0, 0, 0, "YXZ"), spot = new Vector3();
/** How far off this is, or Infinity when it lies behind the camera. */
export function distanceInView(camera: Camera, p: { x: number; y: number; z: number }, behind = 4) {
  camera.getWorldDirection(way);
  at.set(p.x, p.y, p.z).sub(camera.position);
  return at.dot(way) < -behind ? Infinity : at.length();
}
export const standAt = (m: Matrix4, p: { x: number; y: number; z: number; turn: number; pitch: number }) => m.compose(spot.set(p.x, p.y, p.z), turned.setFromEuler(euler.set(p.pitch, p.turn, 0)), one);

/** One mesh for up to `most` copies, filled anew each frame; it is left out altogether while there are none. */
export function filler(geometry: BufferGeometry, material: Material, most: number) {
  const mesh = new InstancedMesh(geometry, material, most);
  mesh.frustumCulled = false;
  return {
    mesh,
    clear: () => void (mesh.count = 0),
    add: (m: Matrix4) => mesh.setMatrixAt(mesh.count++, m),
    done() {
      mesh.visible = mesh.count > 0;
      mesh.instanceMatrix.needsUpdate = true;
    },
  };
}
