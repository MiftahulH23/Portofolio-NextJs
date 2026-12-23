/** Seconds a full sprint lasts and a full rest takes, slower for `spent` legs; the share needed to sprint `again`, and what a real jump gives back. */
export const ENERGY = { lasts: 5, recovers: 12, spent: 20, again: 0.4, jump: 0.15, aloft: 0.35 } as const;
/** Strength left for sprinting, 0 to 1; once `spent` it has to recover first. */
export interface Legs { energy: number; spent: boolean; aloft: number }
export const rest: Legs = { energy: 1, spent: false, aloft: 0 };

export function stepLegs(r: Legs, tick: { air: number; sprinting: boolean }, dt: number): Legs {
  const landed = tick.air === 0 && r.aloft >= ENERGY.aloft ? ENERGY.jump : 0;
  const energy = Math.min(1, Math.max(0, r.energy + landed + (tick.sprinting ? -dt / ENERGY.lasts : dt / (r.spent ? ENERGY.spent : ENERGY.recovers))));
  return { energy, spent: energy === 0 || (r.spent && energy < ENERGY.again), aloft: tick.air > 0 ? r.aloft + dt : 0 };
}
