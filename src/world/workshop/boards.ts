import { BOARDS, type BoardFace } from "../billboards";
import { AREAS, beside, type RoadNet } from "./net";
import { MAIN_GATE } from "./ride";
import { pointAt } from "./road";

export type BoardForm = "wide" | "tall";
export type BoardStyle = "painted" | "blueprint";
/** Sizes of the painted face, in metres, and how high its lower edge hangs. */
export const BOARD: Record<BoardForm, { w: number; h: number; foot: number }> = { wide: { w: 10, h: 5.8, foot: 1.5 }, tall: { w: 5.6, h: 8.4, foot: 1.2 } };
export interface Board { x: number; z: number; turn: number; form: BoardForm; style: BoardStyle; front: BoardFace; back: BoardFace }

const FROM_AREA = 25, APART = 45;

/** The eight boards of Kota Neon, spread around the lap on the left of the road, each at the first spot where `put` finds room. */
export function placeBoards(net: RoadNet, put: (board: Board) => boolean): Board[] {
  const out: Board[] = [], lap = net.loop.length;
  BOARDS.forEach(({ form, front, back }, i) => {
    const tries = Array.from({ length: 41 }, (_, k) => (k % 2 ? 1 : -1) * Math.ceil(k / 2) * 2.5);
    for (const shift of tries) for (const off of [0, 1.5, 3]) {
      const s = (lap * (i + 0.5)) / BOARDS.length + shift, { tan } = pointAt(net.loop, s), { x, z } = beside(net, "loop", s, BOARD[form].w / 2 + 10.2 + off);
      if ([...AREAS, MAIN_GATE].some((a) => Math.hypot(a.x - x, a.z - z) < FROM_AREA) || out.some((o) => Math.hypot(o.x - x, o.z - z) < APART)) continue;
      const board: Board = { x, z, turn: Math.atan2(-tan.x, -tan.z) + 0.1, form, style: i % 2 ? "blueprint" : "painted", front, back };
      if (!put(board)) continue;
      out.push(board);
      return;
    }
    throw new Error(`no room for board ${i + 1}`);
  });
  return out;
}
