"use client";

import { useEffect, useRef } from "react";
import { hex } from "@/world/palette";
import { overWater, shoreline } from "@/world/workshop/island";
import { arrowTurn, toMap } from "@/world/workshop/map-view";
import { type AreaKey, AREAS } from "@/world/workshop/net";
import type { RideRef } from "./ride-ref";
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
/** A gold play button under the number: there is a game here. */
function playSign(g: CanvasRenderingContext2D, x: number, y: number) {
  g.beginPath();
  g.arc(x, y, 14, 0, Math.PI * 2);
  g.fillStyle = GOLD;
  g.fill();
  g.strokeStyle = INK;
  g.lineWidth = 3;
  g.stroke();
  g.beginPath();
  for (const [dx, dy] of [[-4.5, -7.5], [8, 0], [-4.5, 7.5]]) g.lineTo(x + dx, y + dy);
  g.closePath();
  g.fillStyle = INK;
  g.fill();
}

/** Everything that only changes when an area is visited. */
function paper({ net, games }: RideRef, visited: readonly AreaKey[]) {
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
  area(shoreline("island"), "#a9c27a", "#e4cf99");
  area(shoreline("lake"), "#7fbccb", "#e4cf99");
  const line = (points: Point[], width: number, color: string) => {
    trace(g, points);
    g.lineWidth = width;
    g.strokeStyle = color;
    g.stroke();
  };
  const loop = net.loop.samples.map((s) => s.pos), bridge = net.bridge.samples.map((s) => s.pos);
  for (const [width, color] of [[15, "#8a7348"], [10, "#fff3d6"]] as const) {
    line(bridge, width, color);
    line(loop, width, color);
  }
  g.lineCap = "butt";
  g.setLineDash([3, 3]);
  line(net.bridge.samples.map((s) => s.pos).filter((p) => overWater(net.nearestOn("bridge", p.x, p.z))), 10, "#b07a3e");
  g.setLineDash([]);
  g.textAlign = "center";
  g.textBaseline = "middle";
  for (const a of AREAS) {
    const { mx, my } = toMap(a.x, a.z, SIZE), playable = Boolean(games[a.key]);
    if (playable) {
      g.beginPath();
      g.arc(mx, my, 24, 0, Math.PI * 2);
      g.fillStyle = INK;
      g.fill();
      g.beginPath();
      g.arc(mx, my, 22, 0, Math.PI * 2);
      g.fillStyle = GOLD;
      g.fill();
    }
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
    if (playable) playSign(g, mx, my + 29);
    if (visited.includes(a.key)) tick(g, mx + 17, my - 17);
  }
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
      const { bike } = ride.state, me = toMap(bike.x, bike.z, SIZE);
      g.clearRect(0, 0, SIZE, SIZE);
      g.drawImage(map, 0, 0);
      g.save();
      g.translate(me.mx, me.my);
      g.rotate(arrowTurn(bike.heading));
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
      className="size-[196px] rounded-2xl border-[3px] border-[#fff5e0] bg-[#cfe4e6] shadow-[0_6px_20px_rgba(43,35,32,.28)] [@media(pointer:coarse)]:size-24"
    />
  );
}
