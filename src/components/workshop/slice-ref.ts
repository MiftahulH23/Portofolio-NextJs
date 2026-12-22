import type { BikeInput } from "@/world/bike";
import type { RoadPath } from "@/world/workshop/road";
import { stepSlice, type SliceState } from "@/world/workshop/slice";

/** Mutable on purpose: advanced once per frame, and only read by the renderers. */
export interface SliceRef { road: RoadPath; state: SliceState }

export function advance(slice: SliceRef, input: BikeInput, dt: number) {
  slice.state = stepSlice(slice.road, slice.state, input, dt);
}

export function teleport(slice: SliceRef, x: number, z: number, heading: number) {
  slice.state = { ...slice.state, bike: { ...slice.state.bike, x, z, heading, v: 0, steer: 0, lean: 0 } };
}
