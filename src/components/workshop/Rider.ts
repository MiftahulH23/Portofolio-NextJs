import { type BufferGeometry, CapsuleGeometry, Group, InstancedMesh, LatheGeometry, Mesh, MeshStandardMaterial, type Object3D, SphereGeometry, TorusGeometry, Vector2, Vector3 } from "three";
import { Batch } from "./Batch";
import { PALETTE } from "./materials";

const LEG = 0.56, ARM = 0.35;
const CRANK = { y: 0.48, radius: 0.17 };
const HIP = { x: 0.13, y: 1.2, z: -0.26 };
const PEDAL_X = 0.148;
/** Relative to the hips, which the upper body leans around. */
const SHOULDER = { x: 0.21, y: 0.52, z: 0.17 };
/** The grips, and the steering axis they turn around. */
const GRIP = { x: 0.275, y: 1.315, z: 0.42 }, STEERING_Z = 0.5;

const UP = new Vector3(0, 1, 0), AHEAD = new Vector3(0, 0, 1), ELBOW = new Vector3(0, -1, -0.35);
const SHIRT = 0x71805f, OVERALLS = 0x4a4f5c, SKIN = 0xd9a079, LEATHER = 0x8a5a38, HELMET = 0x3c3f45, HAIR = 0x2b1d17;
const HEAD = 0.76, SLIM = 0.84;

/** The joint between two equal halves of length `half` that join `a` to `b`, bent toward `hint`. */
export function joint(a: Vector3, b: Vector3, half: number, hint: Vector3) {
  const along = b.clone().sub(a), reach = Math.min(along.length() / 2, half * 0.999);
  along.normalize();
  const out = hint.clone().addScaledVector(along, -hint.dot(along)).normalize();
  return a.clone().addScaledVector(along, reach).addScaledVector(out, Math.sqrt(half * half - reach * reach));
}

/** `side` is 1 for the rider's left (+X). At crank 0 the right pedal points forward, as in the model. */
export function legPose(crank: number, side: -1 | 1) {
  const hip = new Vector3(side * HIP.x, HIP.y, HIP.z);
  const pedal = new Vector3(side * PEDAL_X, CRANK.y + side * Math.sin(crank) * CRANK.radius, -side * Math.cos(crank) * CRANK.radius);
  return { hip, knee: joint(hip, pedal, LEG, AHEAD), pedal };
}

/** A tapered limb with round ends, running up from the origin. */
function limb(from: number, to: number, length: number) {
  const points: Vector2[] = [];
  for (let i = 0; i <= 4; i++) points.push(new Vector2(from * Math.sin((i / 4) * (Math.PI / 2)), -from * Math.cos((i / 4) * (Math.PI / 2))));
  for (let i = 0; i <= 4; i++) points.push(new Vector2(to * Math.cos((i / 4) * (Math.PI / 2)), length + to * Math.sin((i / 4) * (Math.PI / 2))));
  return new LatheGeometry(points.map((p) => new Vector2(p.x * SLIM, p.y)), 10);
}

/** Hips to helmet, with a backpack; the shirt also colours the helmet's stripes. */
export function torso(shirt = SHIRT) {
  const b = new Batch();
  const body = new LatheGeometry([[0, -0.1], [0.12, -0.09], [0.185, -0.02], [0.19, 0.08], [0.17, 0.2], [0.185, 0.36], [0.2, 0.46], [0.16, 0.56], [0.07, 0.62], [0, 0.63]].map(([x, y]) => new Vector2(x, y)), 14);
  const bib = new LatheGeometry([[0.19, -0.1], [0.202, -0.02], [0.205, 0.08], [0.185, 0.2], [0.194, 0.3]].map(([x, y]) => new Vector2(x, y)), 14);
  const tilt: [number, number, number] = [0.3, 0, 0];
  b.add(body, shirt, { turn: tilt, scale: [1.05, 1, 0.8] }).add(bib, OVERALLS, { turn: tilt, scale: [1.05, 1, 0.82] });
  b.add(new SphereGeometry(0.2, 14, 8), OVERALLS, { at: [0, -0.03, -0.02], scale: [1.05, 0.72, 0.95] });
  b.from({ turn: tilt });
  for (const x of [-0.1, 0.1]) {
    b.add(new CapsuleGeometry(0.022, 0.2, 4, 8), OVERALLS, { at: [x, 0.4, 0.137], turn: [-0.04, 0, x * 0.5], scale: [1.3, 1, 0.6] });
    b.add(new SphereGeometry(0.024, 8, 6), PALETTE.brass.color, { at: [x, 0.285, 0.145], scale: [1, 1, 0.5] });
  }
  // Backpack with a rolled blueprint on top
  b.from({ at: [0, 0.32, -0.12], turn: tilt });
  b.add(new CapsuleGeometry(0.13, 0.17, 4, 12), LEATHER, { scale: [1.15, 1, 0.75] }).add(new CapsuleGeometry(0.075, 0.09, 3, 10), 0x8f5a37, { at: [0, -0.07, -0.085], turn: [0, 0, Math.PI / 2] });
  b.add(new CapsuleGeometry(0.042, 0.34, 4, 12), OVERALLS, { at: [0, 0.225, -0.02], turn: [0, 0, Math.PI / 2] }).add(new SphereGeometry(0.018, 8, 6), PALETTE.brass.color, { at: [0, -0.03, -0.165] });
  // Neck, scarf and head
  b.from({ at: [0, 0.7, 0.23], scale: HEAD });
  b.add(new CapsuleGeometry(0.06, 0.1, 4, 12), SKIN, { at: [0, -0.02, -0.02] }).add(new TorusGeometry(0.078, 0.036, 6, 14), PALETTE.paint_red.color, { at: [0, -0.045, -0.02], turn: [Math.PI / 2 + 0.2, 0, 0] });
  b.add(new SphereGeometry(0.15, 16, 12), SKIN, { at: [0, 0.16, 0.01], scale: [0.94, 1.08, 1] }).add(new SphereGeometry(0.028, 8, 6), SKIN, { at: [0, 0.135, 0.162] });
  for (const x of [-1, 1]) b.add(new SphereGeometry(0.033, 8, 6), SKIN, { at: [x * 0.14, 0.14, 0], scale: [0.6, 1, 0.8] }).add(new SphereGeometry(0.017, 8, 6), HAIR, { at: [x * 0.054, 0.175, 0.146] });
  b.add(new SphereGeometry(0.153, 16, 8, 0, Math.PI * 2, 0, Math.PI * 0.62), HAIR, { at: [0, 0.155, -0.014], turn: [-0.45, 0, 0] });
  b.add(new SphereGeometry(0.182, 20, 9, 0, Math.PI * 2, 0, Math.PI * 0.47), HELMET, { at: [0, 0.2, -0.005], turn: [-0.08, 0, 0], scale: [0.95, 0.95, 1.08] });
  b.add(new TorusGeometry(0.18, 0.014, 5, 20), shirt, { at: [0, 0.213, -0.005], turn: [Math.PI / 2 - 0.08, 0, 0], scale: [0.95, 1.08, 1] });
  for (const x of [-0.075, 0, 0.075]) b.add(new TorusGeometry(0.176, 0.013, 5, 12, Math.PI), shirt, { at: [x, 0.2, -0.005], turn: [0, Math.PI / 2, 0], scale: [1.08, 0.95 - Math.abs(x) * 1.1, 1] });
  return b.build();
}

function shoe() {
  const b = new Batch();
  b.add(new CapsuleGeometry(0.05, 0.15, 3, 10), LEATHER, { at: [0, 0.065, 0.045], turn: [Math.PI / 2, 0, 0], scale: [1, 1, 0.95] });
  b.add(new CapsuleGeometry(0.053, 0.155, 3, 10), SHIRT, { at: [0, 0.026, 0.045], turn: [Math.PI / 2, 0, 0], scale: [1, 1, 0.32] });
  return b.add(new SphereGeometry(0.055, 9, 6), LEATHER, { at: [0, 0.1, -0.025] }).build();
}

const direction = new Vector3();
function aim(part: Object3D, from: Vector3, to: Vector3) {
  part.position.copy(from);
  part.quaternion.setFromUnitVectors(UP, direction.subVectors(to, from).normalize());
}

const PARTS = ["thigh", "shin", "shoe", "sleeve", "forearm", "glove"] as const;
type Part = (typeof PARTS)[number];
/** One of each limb; left and right are the same. White sleeves can be tinted. */
export function limbParts(sleeve = SHIRT): Record<Part, BufferGeometry> {
  return {
    thigh: new Batch().add(limb(0.098, 0.07, LEG), OVERALLS).build(),
    shin: new Batch().add(limb(0.07, 0.048, LEG - 0.09), OVERALLS).build(),
    shoe: shoe(),
    sleeve: new Batch().add(limb(0.066, 0.05, ARM), sleeve).build(),
    forearm: new Batch().add(limb(0.045, 0.034, ARM), SKIN).build(),
    glove: new Batch().add(new SphereGeometry(0.052, 9, 7), LEATHER, { scale: [1.15, 0.9, 1] }).build(),
  };
}

/** Where the upper body and each limb are, measured from the bike; the same objects are moved each time. */
export function riderPose() {
  const upper = new Group(), joints = () => Object.fromEntries(PARTS.map((name) => [name, new Group()])) as Record<Part, Group>;
  const sides = ([-1, 1] as const).map((side) => ({ side, ...joints() }));
  return (crank: number, v: number, gas: boolean, steer = 0) => {
    const lean = Math.min(0.2, Math.max(0, v) * 0.007), lift = gas ? Math.abs(Math.sin(crank)) * 0.012 : 0;
    upper.position.set(0, HIP.y + lift, HIP.z);
    upper.rotation.set(lean, 0, 0);
    upper.updateMatrix();
    for (const s of sides) {
      const { hip, knee, pedal } = legPose(crank, s.side);
      aim(s.thigh, hip, knee);
      aim(s.shin, knee, pedal);
      s.shoe.position.copy(pedal).setY(pedal.y + 0.012);
      s.shoe.rotation.x = 0.12 + 0.14 * s.side * Math.cos(crank);
      const shoulder = new Vector3(s.side * SHOULDER.x, SHOULDER.y, SHOULDER.z).applyAxisAngle(new Vector3(1, 0, 0), lean).add(upper.position);
      const grip = new Vector3(s.side * GRIP.x, GRIP.y, GRIP.z - STEERING_Z).applyAxisAngle(UP, steer);
      grip.z += STEERING_Z;
      const elbow = joint(shoulder, grip, ARM, ELBOW.clone().setX(s.side * 0.6));
      aim(s.sleeve, shoulder, elbow);
      aim(s.forearm, elbow, grip);
      s.glove.position.copy(grip);
      for (const name of PARTS) s[name].updateMatrix();
    }
    return { upper, sides };
  };
}

export function createRider() {
  const group = new Group(), material = new MeshStandardMaterial({ vertexColors: true, roughness: 0.7 }), at = riderPose();
  const upper = new Mesh(torso(), material);
  upper.castShadow = upper.receiveShadow = true;
  group.add(upper);
  const limbs = limbParts();
  // Left and right are drawn together.
  const drawn = PARTS.map((name) => {
    const mesh = new InstancedMesh(limbs[name], material, 2);
    // Gloves are hidden in the shadow of the arms and the handlebar.
    mesh.castShadow = name !== "glove";
    mesh.receiveShadow = true;
    mesh.frustumCulled = false;
    group.add(mesh);
    return { name, mesh };
  });

  function pose(crank: number, v: number, gas: boolean, steer = 0) {
    const { upper: body, sides } = at(crank, v, gas, steer);
    upper.position.copy(body.position);
    upper.rotation.copy(body.rotation);
    for (const { name, mesh } of drawn) {
      sides.forEach((s, i) => {
        mesh.setMatrixAt(i, s[name].matrix);
      });
      mesh.instanceMatrix.needsUpdate = true;
    }
  }
  pose(0, 0, false);
  return {
    group,
    pose,
    dispose() {
      group.children.forEach((m) => (m as Mesh).geometry.dispose());
      drawn.forEach(({ mesh }) => mesh.dispose());
      material.dispose();
    },
  };
}
