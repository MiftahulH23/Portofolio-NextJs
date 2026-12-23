import { CapsuleGeometry, SphereGeometry, TorusGeometry, Vector3 } from "three";
import { Batch } from "../Batch";

const WHITE = 0xffffff, PLAIN = { rubber: WHITE, frame: WHITE, trousers: WHITE, shirt: WHITE, skin: WHITE }, REAL = { rubber: 0x2c2622, frame: 0xd8c9a8, trousers: 0x4a4f5c, shirt: WHITE, skin: 0xd9a079 };

/** A plain figure on a bicycle in one piece, for a glow, a shadow, or somebody far away. Only the shirt of a `real` one is white. */
export function cyclist(real = false) {
  const b = new Batch(8), c = real ? REAL : PLAIN;
  for (const z of [-0.62, 0.62]) b.add(new TorusGeometry(0.44, 0.035, 6, 22), c.rubber, { at: [0, 0.46, z], turn: [0, Math.PI / 2, 0] });
  const bar = (color: number, from: [number, number, number], to: [number, number, number], r: number) => {
    const a = new Vector3(...from), way = new Vector3(...to).sub(a), long = way.length();
    b.cylinder(color, [r, r, long], [(from[0] + to[0]) / 2, (from[1] + to[1]) / 2, (from[2] + to[2]) / 2], [Math.atan2(Math.hypot(way.x, way.z), way.y), Math.atan2(way.x, way.z), 0], 6);
  };
  bar(c.frame, [0, 0.46, -0.62], [0, 0.95, -0.22], 0.025);
  bar(c.frame, [0, 0.42, 0], [0, 0.95, 0.42], 0.03);
  bar(c.frame, [0, 0.95, -0.22], [0, 0.95, 0.42], 0.03);
  bar(c.frame, [0, 0.46, 0.62], [0, 1.1, 0.4], 0.028);
  bar(c.frame, [-0.28, 1.12, 0.38], [0.28, 1.12, 0.38], 0.02);
  for (const s of [-1, 1]) {
    bar(c.trousers, [s * 0.1, 1, -0.2], [s * 0.13, 0.72, 0.18], 0.075);
    bar(c.trousers, [s * 0.13, 0.72, 0.18], [s * 0.13, 0.32 + 0.12 * s, 0.02], 0.055);
    bar(c.shirt, [s * 0.18, 1.45, 0.06], [s * 0.26, 1.13, 0.36], 0.045);
  }
  b.add(new CapsuleGeometry(0.15, 0.36, 3, 10), c.shirt, { at: [0, 1.24, -0.08], turn: [0.45, 0, 0] });
  b.add(new SphereGeometry(0.15, 12, 9), c.skin, { at: [0, 1.72, 0.12] });
  if (real) b.add(new SphereGeometry(0.17, 12, 6, 0, Math.PI * 2, 0, Math.PI * 0.5), 0x3c3f45, { at: [0, 1.75, 0.11] });
  return b.build();
}
