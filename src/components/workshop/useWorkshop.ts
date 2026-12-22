"use client";

import { useSyncExternalStore } from "react";
import { INITIAL_STATE, type WorldState } from "@/world/store";
import { workshopStore } from "@/world/workshop/areas";

/** Selector must return a primitive or a reference already stored in the state (never a fresh object). */
export function useWorkshop<T>(select: (s: WorldState) => T): T {
  return useSyncExternalStore(workshopStore.subscribe, () => select(workshopStore.getState()), () => select(INITIAL_STATE));
}
