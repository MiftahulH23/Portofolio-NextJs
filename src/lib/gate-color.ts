import type { CSSProperties } from "react";
import { GATE_KEYS, type GateKey } from "@/world/gates";

/** The colour of each area on the island, light enough to be read on a dark card. */
export const AREA_INKS = ["#f39a83", "#7fcfa8", "#e8b75f", "#8fbcea", "#dba3cc", "#79cbd4"];
export const gateHex = (key: GateKey) => AREA_INKS[GATE_KEYS.indexOf(key)];

/** Exposes the colour to Tailwind as `var(--gate)`. */
export const gateStyle = (key: GateKey) => ({ "--gate": gateHex(key) }) as CSSProperties;
