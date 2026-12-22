const DOOR_OPEN = 1.75, GEAR_RATIO = 4;
/** Teeth on each gear, left to right, as in the model. */
const TEETH = [36, 24, 24, 36];

/** Angles in radians for a gate that is `open` from 0 to 1. */
export function gatePose(open: number, reduce: boolean): { door: number; gear: number } {
  if (reduce) return { door: DOOR_OPEN, gear: 0 };
  const door = open * open * (3 - 2 * open) * DOOR_OPEN;
  return { door, gear: door * GEAR_RATIO };
}

/** How far gear `index` turns when the first one turns by `angle`. */
export const gearAngle = (index: number, angle: number) => ((index % 2 ? -1 : 1) * angle * TEETH[0]) / TEETH[index];
