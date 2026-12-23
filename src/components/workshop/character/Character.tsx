"use client";

import { useMemo } from "react";
import { useGLTF } from "@react-three/drei";
import type { Tier } from "@/world/store";
import { useDisposeOnChange } from "../../world/useDisposeOnChange";
import { createCharacter } from "./body";

const URL = { high: "/models/character.glb", low: "/models/character-light.glb" };

/** The main character, ready to be posed. Suspends while its model loads. */
export function useCharacter(tier: Tier) {
  // Its own paints, not the workshop's. Draco off, Meshopt on, as for every other model.
  const { scene } = useGLTF(URL[tier], false, true), character = useMemo(() => createCharacter(scene), [scene]);
  useDisposeOnChange(useMemo(() => [character], [character]));
  return character;
}
