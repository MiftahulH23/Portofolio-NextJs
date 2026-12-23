"use client";

import { useEffect, useRef } from "react";
import { hex } from "@/world/palette";
import { FIELD, PLOTS } from "@/world/workshop/fields";
import { MACHINE, overWater, shoreline } from "@/world/workshop/island";
import { arrowTurn, signSpot, toMap } from "@/world/workshop/map-view";
import { type AreaKey, AREAS } from "@/world/workshop/net";
import { COURSE, START_LINE } from "@/world/workshop/race/course";
import { isTalker } from "@/world/workshop/talks";
import { ghostAt } from "@/world/workshop/race/ghost";
import { canMount, type RideRef, visitor } from "./ride-ref";
import { AREA_COLORS } from "./shapes";
import { useWorkshop } from "./useWorkshop";

const SIZE = 400;

type Point = { x: number; z: number };
function trace(g: CanvasRenderingContext2D, points: Point[], close = false) {
  g.beginPath();
  for (const p of points) {
    const { mx, my } = toMap(p.x, p.z, SIZE);
    g.lineTo(mx, my);
  }
  if (close) g.closePath();
}

/** A check mark, so visited areas differ by more than colour. */
function tick(g: CanvasRenderingContext2D, x: number, y: number) {
  g.beginPath();
  g.arc(x, y, 12, 0, Math.PI * 2);
  g.fillStyle = "#2b2320";
  g.fill();
  g.strokeStyle = "#fff5e0";
  g.lineWidth = 2;
  g.stroke();
  g.beginPath();
  for (const [dx, dy] of [[-5, 0], [-1.5, 4], [5.5, -4.5]]) g.lineTo(x + dx, y + dy);
  g.lineWidth = 3.5;
  g.stroke();
}

const GOLD = "#ffc23d", INK = "#2b2320";
/** A chequered flag where the race starts. */
function flag(g: CanvasRenderingContext2D, x: number, y: number) {
  const S = 7;
  g.fillStyle = INK;
  g.fillRect(x - 3, y - 34, 4, 36);
  g.fillRect(x - 3, y - 36, 4 * S + 6, 3 * S + 6);
  for (let i = 0; i < 4; i++) for (let k = 0; k < 3; k++) {
    g.fillStyle = (i + k) % 2 ? INK : GOLD;
    g.fillRect(x + i * S, y - 33 + k * S, S, S);
  }
}
function dot(g: CanvasRenderingContext2D, at: Point, r: number, fill: string) {
  const { mx, my } = toMap(at.x, at.z, SIZE);
  g.beginPath();
  g.arc(mx, my, r, 0, Math.PI * 2);
  g.fillStyle = fill;
  g.fill();
  g.lineWidth = 4;
  g.strokeStyle = INK;
  g.stroke();
}

/** A little speech bubble for somebody with something to tell; quieter once they have. */
function bubble(g: CanvasRenderingContext2D, at: Point, met: boolean) {
  const { mx, my } = signSpot(at.x, at.z, SIZE);
  g.beginPath();
  for (const [x, y] of [[-10, -9], [10, -9], [10, 5], [2, 5], [-4, 12], [-4, 5], [-10, 5]]) g.lineTo(mx + x, my + y);
  g.closePath();
  g.lineWidth = 5;
  g.strokeStyle = INK;
  g.stroke();
  g.fillStyle = met ? "#a39a86" : "#fff1d0";
  g.fill();
}

/** A parcel tied with ribbon, for an address. */
function box(g: CanvasRenderingContext2D, at: Point) {
  const { mx, my } = toMap(at.x, at.z, SIZE), R = 14;
  g.fillStyle = INK;
  g.fillRect(mx - R - 4, my - R - 4, 2 * R + 8, 2 * R + 8);
  g.fillStyle = GOLD;
  g.fillRect(mx - R, my - R, 2 * R, 2 * R);
  g.fillStyle = "#a8402c";
  g.fillRect(mx - 3, my - R, 6, 2 * R);
  g.fillRect(mx - R, my - 3, 2 * R, 6);
}

/** Everything that only changes when an area is visited. */
function paper({ net, layout }: RideRef, visited: readonly AreaKey[]) {
  const cv = document.createElement("canvas");
  cv.width = cv.height = SIZE;
  const g = cv.getContext("2d")!;
  g.lineJoin = g.lineCap = "round";
  const area = (points: Point[], fill: string, edge: string) => {
    trace(g, points, true);
    g.fillStyle = fill;
    g.fill();
    g.lineWidth = 3;
    g.strokeStyle = edge;
    g.stroke();
  };
  area(shoreline("island"), "#46562f", "#a88f62");
  area(shoreline("lake"), "#27424c", "#a88f62");
  // The rice fields, and the crowns of the oil palms.
  const block = (r: typeof FIELD) => [{ x: r.x0, z: r.z0 }, { x: r.x1, z: r.z0 }, { x: r.x1, z: r.z1 }, { x: r.x0, z: r.z1 }];
  area(block(FIELD), "#6f7a3c", "#6f7a3c");
  for (const p of PLOTS) {
    trace(g, block(p), true);
    g.fillStyle = p.crop === "young" ? "#7d99a0" : p.crop === "green" ? "#8fa644" : "#c9a94e";
    g.fill();
  }
  g.fillStyle = "#2f4a26";
  for (const t of layout.things) if (t.kind === "oil") {
    const { mx, my } = toMap(t.x, t.z, SIZE);
    g.beginPath();
    g.arc(mx, my, 5, 0, Math.PI * 2);
    g.fill();
  }
  const line = (points: Point[], width: number, color: string) => {
    trace(g, points);
    g.lineWidth = width;
    g.strokeStyle = color;
    g.stroke();
  };
  const loop = net.loop.samples.map((s) => s.pos), bridge = net.bridge.samples.map((s) => s.pos);
  for (const [width, color] of [[15, "#1f1b1c"], [10, "#dcc79a"]] as const) {
    line(bridge, width, color);
    line(loop, width, color);
  }
  g.lineCap = "butt";
  g.setLineDash([3, 3]);
  line(net.bridge.samples.map((s) => s.pos).filter((p) => overWater(net.nearestOn("bridge", p.x, p.z))), 10, "#8a5f36");
  g.setLineDash([]);
  g.textAlign = "center";
  g.textBaseline = "middle";
  for (const a of AREAS) {
    const { mx, my } = toMap(a.x, a.z, SIZE);
    g.beginPath();
    g.arc(mx, my, 17, 0, Math.PI * 2);
    g.fillStyle = hex(AREA_COLORS[a.index]);
    g.fill();
    g.lineWidth = 3;
    g.strokeStyle = "#fff5e0";
    g.stroke();
    g.fillStyle = "#fff5e0";
    g.font = "bold 23px system-ui, sans-serif";
    g.fillText(String(a.index + 1), mx, my + 1);
    if (visited.includes(a.key)) tick(g, mx + 17, my - 17);
  }
  const start = toMap(START_LINE.x, START_LINE.z, SIZE);
  flag(g, start.mx + 14, start.my + 8);
  return cv;
}

export function WorkshopMinimap({ ride }: { ride: RideRef }) {
  const ref = useRef<HTMLCanvasElement>(null), visited = useWorkshop((s) => s.visited);
  useEffect(() => {
    const g = ref.current?.getContext("2d");
    if (!g) return;
    const map = paper(ride, visited);
    let raf = 0, last = -Infinity;
    const draw = (t: number) => {
      raf = requestAnimationFrame(draw);
      if (t - last < 1000 / 15) return;
      last = t;
      const at = visitor(ride), me = toMap(at.x, at.z, SIZE);
      g.clearRect(0, 0, SIZE, SIZE);
      g.drawImage(map, 0, 0);
      const { race, best } = ride;
      if (race?.phase === "running") {
        COURSE.forEach((c, i) => i > race.next && dot(g, c, 6, "#f6ead6"));
        for (const r of ride.rivals) dot(g, r.ride.bike, 9, hex(r.color));
        const ghost = ride.settings.get().ghost && ghostAt(best.load()?.trail ?? [], race.seconds);
        if (ghost) dot(g, ghost, 9, "#9fd8ff");
        dot(g, COURSE[race.next], 14, GOLD);
      }
      const { courier } = ride;
      if (courier && courier.phase !== "over") courier.stops.forEach((s, i) => !courier.done[i] && box(g, s));
      ride.lanterns.forEach((lit, i) => dot(g, { x: MACHINE.x + 26 * Math.sin((i * Math.PI) / 3), z: MACHINE.z + 26 * Math.cos((i * Math.PI) / 3) }, lit ? 9 : 6, lit ? GOLD : "#5d7680"));
      if (canMount(ride)) for (const v of ride.villagers) if (isTalker(v.look)) bubble(g, v, ride.met.has(v.look));
      if (ride.walk) dot(g, ride.state.bike, 9, "#c8423a");
      g.save();
      g.translate(me.mx, me.my);
      g.rotate(arrowTurn(at.heading));
      g.beginPath();
      for (const [x, y] of [[0, -21], [14, 15], [0, 7], [-14, 15]]) g.lineTo(x, y);
      g.closePath();
      g.lineJoin = "round";
      g.lineWidth = 7;
      g.strokeStyle = "#fff5e0";
      g.stroke();
      g.fillStyle = "#2b2320";
      g.fill();
      g.restore();
    };
    raf = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(raf);
  }, [ride, visited]);
  return (
    <canvas
      ref={ref}
      width={SIZE}
      height={SIZE}
      aria-hidden="true"
      className="size-[196px] rounded-2xl border border-white/15 bg-[#1c2f38] shadow-[0_6px_20px_rgba(0,0,0,.4)] [@media(pointer:coarse)]:size-24"
    />
  );
}
