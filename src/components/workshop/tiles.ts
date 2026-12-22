import { Box3, BufferGeometry, Sphere, Vector3 } from "three";

/** The island fits in a square this wide. */
export const AREA = 400;

/** Cuts a large surface into `n` by `n` squares that share its points, so what is out of view isn't drawn. */
export function tiles(whole: BufferGeometry, n: number): BufferGeometry[] {
  const pos = whole.getAttribute("position"), index = whole.getIndex(), parts: number[][] = Array.from({ length: n * n }, () => []);
  const of = (v: number) => Math.min(n - 1, Math.max(0, Math.floor((v / AREA + 0.5) * n)));
  for (let i = 0; i < (index ?? pos).count; i += 3) {
    const [a, b, c] = [i, i + 1, i + 2].map((k) => (index ? index.getX(k) : k));
    parts[of((pos.getX(a) + pos.getX(b) + pos.getX(c)) / 3) * n + of((pos.getZ(a) + pos.getZ(b) + pos.getZ(c)) / 3)].push(a, b, c);
  }
  return parts.filter((p) => p.length).map((p) => {
    const g = new BufferGeometry(), box = new Box3(), v = new Vector3();
    for (const [name, values] of Object.entries(whole.attributes)) g.setAttribute(name, values);
    g.setIndex(p);
    for (const k of p) box.expandByPoint(v.fromBufferAttribute(pos, k));
    g.boundingBox = box;
    g.boundingSphere = box.getBoundingSphere(new Sphere());
    return g;
  });
}
