import type { BikeInput } from "./bike";

/** What the rider holds down right now; the keyboard and the buttons on screen write to it. */
export const bikeInput: BikeInput = { gas: false, brake: false, left: false, right: false, boost: false };
