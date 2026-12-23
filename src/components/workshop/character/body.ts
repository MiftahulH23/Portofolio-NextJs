import { Bone, BufferGeometry, Color, Float32BufferAttribute, Group, Matrix4, Mesh, MeshStandardMaterial, type Object3D, Skeleton, SkinnedMesh, Uint16BufferAttribute, Vector3 } from "three";
import { smoothstep } from "@/world/workshop/island";
import { type Part, type Pose, WAIST } from "./poses";

/** The figure's paints as they look at dusk, by the names in the model. */
const PAINT: Record<string, number> = {
  skin: 0xc48f6c, hair: 0x15100e, brow: 0x241915, lip: 0x9a5a49, eye_white: 0xd8cec2, eye_dark: 0x120b08,
  shirt: 0xb8a47c, denim: 0x293550, sneaker: 0xcfc9bc, sole: 0xe0dacd, leather: 0x5f3a24, helmet: 0x33363c, strap: 0x261c16, steel: 0x9aa0a4,
};
const LIMBS = ["upperarm", "forearm", "hand", "thigh", "shin", "foot"] as const;
const BONES: Part[] = ["torso", "chest", "head", ...LIMBS.flatMap((n) => [`${n}_l`, `${n}_r`] as Part[])];
/** What comes after a joint, and how far around it the two parts bend together. */
const NEXT: Partial<Record<(typeof LIMBS)[number], (typeof LIMBS)[number]>> = { upperarm: "forearm", forearm: "hand", thigh: "shin" }, SOFT = 0.1;

function boneOf(o: Object3D): Part {
  let on: Object3D | null = o;
  while (on && !BONES.includes(on.name as Part)) on = on.parent;
  if (!on) throw new Error(`"${o.name}" belongs to no part of the character`);
  return on.name as Part;
}
const under = (o: Object3D, name: string): boolean => o.name === name || (o.parent !== null && under(o.parent, name));

/** One skinned mesh for the whole figure, hair first and helmet last, so that either can be left out. The source is only read. */
export function createCharacter(source: Group) {
  source.updateMatrixWorld(true);
  const pivots = BONES.map((name) => {
    // The waist is no part of the model; the shirt bends there.
    const node = source.getObjectByName(name === "chest" ? "torso" : name);
    if (!node) throw new Error(`character model has no "${name}"`);
    const at = new Vector3().setFromMatrixPosition(node.matrixWorld);
    return name === "chest" ? at.add(WAIST) : at;
  });
  /** The joint above or below a height that a spot of this part bends with. */
  const bend = (part: Part, y: number, stiff: boolean): [Part, number] | null => {
    if (part === "torso") return ["chest", stiff ? 1 : smoothstep(-0.14, 0.14, y - pivots[BONES.indexOf("chest")].y)];
    const [name, side] = part.split("_") as [(typeof LIMBS)[number], string];
    const next = NEXT[name] && (`${NEXT[name]}_${side}` as Part), before = LIMBS.find((n) => NEXT[n] === name), above = before && (`${before}_${side}` as Part);
    if (next && y - pivots[BONES.indexOf(next)].y < SOFT) return [next, smoothstep(SOFT, -SOFT, y - pivots[BONES.indexOf(next)].y)];
    if (above && pivots[BONES.indexOf(part)].y - y < SOFT) return [above, smoothstep(-SOFT, SOFT, y - pivots[BONES.indexOf(part)].y)];
    return null;
  };

  const meshes: { mesh: Mesh; order: number }[] = [];
  source.traverse((o) => o instanceof Mesh && meshes.push({ mesh: o, order: under(o, "hair") ? 0 : under(o, "helmet") ? 2 : 1 }));
  meshes.sort((a, b) => a.order - b.order);
  const position: number[] = [], normal: number[] = [], color: number[] = [], skinIndex: number[] = [], skinWeight: number[] = [], index: number[] = [], ends = [0, 0, 0];
  const v = new Vector3(), tint = new Color();
  for (const { mesh, order } of meshes) {
    const from = position.length / 3, at = mesh.geometry.getAttribute("position"), facing = mesh.geometry.getAttribute("normal"), part = boneOf(mesh), stiff = under(mesh, "backpack"), own = BONES.indexOf(part);
    tint.set(PAINT[(mesh.material as MeshStandardMaterial).name] ?? PAINT.shirt);
    for (let i = 0; i < at.count; i++) {
      v.fromBufferAttribute(at, i).applyMatrix4(mesh.matrixWorld);
      position.push(v.x, v.y, v.z);
      const other = bend(part, v.y, stiff);
      skinIndex.push(own, other ? BONES.indexOf(other[0]) : 0, 0, 0);
      skinWeight.push(1 - (other?.[1] ?? 0), other?.[1] ?? 0, 0, 0);
      v.fromBufferAttribute(facing, i).transformDirection(mesh.matrixWorld);
      normal.push(v.x, v.y, v.z);
      color.push(tint.r, tint.g, tint.b);
    }
    for (const i of mesh.geometry.index!.array) index.push(from + i);
    ends[order] = index.length;
  }
  const geometry = new BufferGeometry();
  for (const [name, array, size] of [["position", position, 3], ["normal", normal, 3], ["color", color, 3], ["skinWeight", skinWeight, 4]] as const) geometry.setAttribute(name, new Float32BufferAttribute(array, size));
  geometry.setAttribute("skinIndex", new Uint16BufferAttribute(skinIndex, 4));
  geometry.setIndex(index);

  const bones = BONES.map((name) => Object.assign(new Bone(), { name }));
  const material = new MeshStandardMaterial({ vertexColors: true, roughness: 0.72 }), mesh = new SkinnedMesh(geometry, material);
  mesh.add(...bones);
  mesh.bind(new Skeleton(bones, pivots.map((p) => new Matrix4().makeTranslation(p.clone().negate()))), new Matrix4());
  mesh.castShadow = mesh.receiveShadow = true;
  // Its size changes with every pose, and it is nearly always in view.
  mesh.frustumCulled = false;
  const group = new Group();
  group.add(mesh);

  const helmet = (on: boolean) => geometry.setDrawRange(on ? ends[0] : 0, on ? ends[2] - ends[0] : ends[1]);
  helmet(false);
  return {
    group,
    helmet,
    pose(pose: Pose) {
      for (const bone of bones) {
        bone.position.copy(pose[bone.name as Part].at);
        bone.quaternion.copy(pose[bone.name as Part].turn);
      }
    },
    triangles: () => geometry.drawRange.count / 3,
    dispose() {
      geometry.dispose();
      material.dispose();
      mesh.skeleton.dispose();
    },
  };
}
export type Character = ReturnType<typeof createCharacter>;
