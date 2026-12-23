"use client";

import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { AdditiveBlending, BoxGeometry, type BufferGeometry, ConeGeometry, Group, IcosahedronGeometry, Mesh, MeshBasicMaterial, MeshStandardMaterial, SphereGeometry, TorusGeometry } from "three";
import { useLanguage } from "@/context/LanguageContext";
import { usePrefersReducedMotion } from "@/hooks/usePrefersReducedMotion";
import type { AreaKey } from "@/world/workshop/net";
import { type GameKey, type Play, type States } from "@/world/workshop/games/game";
import { BOX_NEAR, boxPlace, FALL_SECONDS, onTime, WASTE } from "@/world/workshop/games/timing";
import { groundOf } from "@/world/workshop/games/trail";
import { sortingSpot, TOWER_FOOT as FOOT } from "@/world/workshop/games/view";
import { assemblyLine, lanternTower } from "@/world/workshop/machines";
import { useDisposeOnChange } from "../../world/useDisposeOnChange";
import { Batch } from "../Batch";
import { BELT } from "../machines/AssemblyLine";
import type { RideRef } from "../ride-ref";

const GOLD = 0xffc23d, LIGHT = 0xfff2a8, GREEN = 0x2f7d5b, CREAM = 0xefe3c8, BRASS = 0xdca63a, DARK = 0x3a3331;
interface Cue<K extends GameKey> { group: Group; all: { dispose(): void }[]; show(state: States[K], play: Play, still: boolean, time: number): void }

const glowing = (color: number, opacity = 1) => new MeshBasicMaterial({ color, toneMapped: false, transparent: opacity < 1, opacity, depthWrite: opacity === 1, ...(opacity < 1 && { blending: AdditiveBlending }) });
const painted = () => new MeshStandardMaterial({ vertexColors: true, roughness: 0.55 });
const mesh = (to: Group, geometry: BufferGeometry, material: MeshBasicMaterial | MeshStandardMaterial) => {
  const m = new Mesh(geometry, material);
  to.add(m);
  return m;
};
/** Swells while a press would count, which also shows it to those who can't tell the colours apart. */
const beat = (good: boolean) => (good ? 1.18 : 1);

/** Draws a machine's game on its ground while it is being played. It needs no model, so the game works without one. */
function Shown<K extends GameKey>({ ride, area, game, cue }: { ride: RideRef; area: AreaKey; game: K; cue: Cue<K> }) {
  const still = usePrefersReducedMotion(), g = groundOf(ride.layout, area), ref = useRef<Group>(null);
  useDisposeOnChange(cue.all);
  useFrame(({ clock }) => {
    const { play } = ride.referee, on = play?.game.key === game;
    if (!ref.current) return;
    ref.current.visible = on;
    if (on) cue.show(play.state as States[K], play, still, clock.elapsedTime);
  });
  return <group ref={ref} visible={false} position={[g.x, g.y, g.z]} rotation-y={g.turn}><primitive object={cue.group} /></group>;
}

/** The light that runs round the name plates, the gold frame it has to reach, and a ring of light on each finished storey. */
function lanternCue(rings: ReturnType<typeof lanternTower>["rings"]): Cue<"lanterns"> {
  const group = new Group(), gold = glowing(GOLD), white = glowing(LIGHT), halo = glowing(GOLD, 0.4), done = glowing(0xffb545);
  const rim = new Batch().box(CREAM, [2.1, 0.14, 0.12], [0, 0.45, 0]).box(CREAM, [2.1, 0.14, 0.12], [0, -0.45, 0]).box(CREAM, [0.14, 1.04, 0.12], [-1.05, 0, 0]).box(CREAM, [0.14, 1.04, 0.12], [1.05, 0, 0]).build();
  const ball = new SphereGeometry(0.34, 14, 10), haze = new SphereGeometry(0.72, 14, 10);
  const frame = mesh(group, rim, gold), light = new Group(), hoops = rings.map((r) => new TorusGeometry(r.radius + 0.05, 0.09, 6, 40).rotateX(Math.PI / 2));
  mesh(light, ball, white);
  mesh(light, haze, halo);
  group.add(light);
  const lit = hoops.map((h, i) => {
    const m = mesh(group, h, done);
    m.position.y = FOOT + rings[i].y + 0.1;
    return m;
  });
  return {
    group, all: [gold, white, halo, done, rim, ball, haze, ...hoops],
    show(s, { game }, still) {
      const ring = rings[Math.min(s.done, rings.length - 1)], y = FOOT + ring.y - 0.51, at = still ? Math.round(s.at * 2) / 2 : s.at;
      const a = (at / ring.plates.length) * Math.PI * 2, r = ring.radius + 0.45;
      frame.position.set(0, y, ring.radius + 0.16);
      frame.scale.setScalar(beat(onTime(game, s)));
      light.position.set(Math.sin(a) * r, y, Math.cos(a) * r);
      lit.forEach((m, i) => (m.visible = i < s.done));
    },
  };
}

/** The player's own box, the arrow over the next press, and the stretch of belt where a try counts. */
function assemblyCue(line: ReturnType<typeof assemblyLine>): Cue<"assembly"> {
  const group = new Group(), paint = painted(), gold = glowing(GOLD), zone = glowing(GOLD, 0.55), n = line.stations.length, high = Math.min(0.42, 1.2 / n);
  const tray = new Batch().box(CREAM, [1.6, 0.3, 1.7], [0, 0.15, 0]).box(0xc4482f, [1.62, 0.1, 1.72], [0, 0.16, 0]).build();
  const tiers = line.stations.map((_, i) => new Batch().box([0xc4482f, 0xe0a92e, 0x2f6fa3, GREEN][i % 4], [1.3 - i * (0.7 / Math.max(3, n)), high, 1.3 - i * (0.7 / Math.max(3, n))], [0, 0.3 + (i + 0.5) * high, 0]).build());
  const strip = new BoxGeometry(BOX_NEAR * 2, 0.05, 2.3), head = new ConeGeometry(0.5, 0.9, 4).rotateX(Math.PI);
  const box = new Group(), layers = [tray, ...tiers].map((g) => mesh(box, g, paint)), mark = mesh(group, strip, zone), arrow = mesh(group, head, gold);
  group.add(box);
  return {
    group, all: [paint, gold, zone, tray, ...tiers, strip, head],
    show(s, { game }, still, time) {
      const { x, station } = boxPlace(line, s), whole = station === 0 && s.done > 0 && x > line.stations[0].x + BOX_NEAR, next = line.stations[station].x;
      box.position.set(x, BELT, 0);
      layers.forEach((m, i) => (m.visible = i <= (whole ? n : station)));
      mark.position.set(next, BELT + 0.04, 0);
      arrow.position.set(next, 2.55 + (still ? 0 : Math.sin(time * 6) * 0.1), 2.15);
      arrow.scale.setScalar(beat(onTime(game, s)) ** 2);
    },
  };
}

const TINT = [GREEN, 0xe0a92e, 0x2f6fa3];
/** Round, square and pointed, so waste and bins also match by shape. */
const shape = (kind: number, size: number) => [new IcosahedronGeometry(size * 0.62, 1), new BoxGeometry(size, size, size), new ConeGeometry(size * 0.66, size * 1.2, 14)][kind];
const HANG = 3.75, IN_BIN = 1;

/** Three bins on a turntable, and the waste that hangs over the one in front. */
function sortingCue(): Cue<"sorting"> {
  const group = new Group(), paint = painted();
  const stand = new Batch().cylinder(CREAM, [2.7, 2.9, 0.24], [0, 0.12, -1.2], undefined, 24).cylinder(BRASS, [2.72, 2.72, 0.07], [0, 0.22, -1.2], undefined, 24);
  for (const x of [-2.5, 2.5]) stand.box(GREEN, [0.22, 5, 0.22], [x, 2.5, -1.2]).ball(BRASS, 0.2, [x, 5.1, -1.2], [1, 1, 1], 1);
  stand.box(GREEN, [5.2, 0.26, 0.26], [0, 4.85, -1.2]).box(GREEN, [0.22, 0.22, 1.4], [0, 4.85, -0.6]).cylinder(BRASS, [0.4, 0.55, 0.35], [0, 4.6, 0], undefined, 14);
  // A plain back, so the waste stands out from the machine behind it.
  stand.box(CREAM, [2.1, 1.9, 0.1], [0, 3.75, -1.2]).box(BRASS, [2.3, 0.1, 0.14], [0, 2.78, -1.2]).box(GREEN, [0.12, 1.9, 0.14], [-1.1, 3.75, -1.2]).box(GREEN, [0.12, 1.9, 0.14], [1.1, 3.75, -1.2]);
  const base = stand.build(), waste = [0, 1, 2].map((k) => new Batch().add(shape(k, 0.8), TINT[k]).build());
  const bins = [0, 1, 2].map((k) => {
    const b = new Batch();
    b.box(TINT[k], [1.5, 1.15, 0.1], [0, 0.58, 0.6]).box(TINT[k], [1.5, 1.15, 0.1], [0, 0.58, -0.6]).box(TINT[k], [0.1, 1.15, 1.2], [-0.7, 0.58, 0]).box(TINT[k], [0.1, 1.15, 1.2], [0.7, 0.58, 0]).box(DARK, [1.4, 0.06, 1.2], [0, 0.3, 0]);
    for (const z of [-0.62, 0.62]) b.box(CREAM, [1.66, 0.12, 0.16], [0, 1.18, z]);
    for (const x of [-0.75, 0.75]) b.box(CREAM, [0.16, 0.12, 1.3], [x, 1.18, 0]);
    return b.add(shape(k, 0.55), CREAM, { at: [0, 0.58, 0.66], scale: [1, 1, 0.3] }).build();
  });
  mesh(group, base, paint);
  const tubs = bins.map((g) => mesh(group, g, paint)), falling = waste.map((g) => mesh(group, g, paint));
  let shown = 2, wanted = 2;
  return {
    group, all: [paint, base, ...waste, ...bins],
    show(s, { game }, still, time) {
      wanted += (s.bin - (wanted % 3) + 3) % 3;
      if (wanted - shown > 1.5) shown = wanted - 1;
      shown = still ? wanted : shown + (wanted - shown) * 0.25;
      const good = onTime(game, s);
      tubs.forEach((m, k) => {
        const a = ((k - shown) * Math.PI * 2) / 3, front = (1 + Math.cos(a)) / 2;
        m.position.set(Math.sin(a) * 1.7, 0.24, Math.cos(a) * 1.2 - 1.2);
        m.scale.setScalar((0.62 + 0.38 * front) * (k === s.bin ? beat(good) : 1));
      });
      const down = s.kind < 0, kind = down ? WASTE[s.done - 1] : s.kind, t = down ? 1 - s.wait / FALL_SECONDS : 0;
      falling.forEach((m, k) => {
        m.visible = k === kind && t < 0.6;
        m.position.set(0, down ? HANG - (HANG - IN_BIN) * Math.min(1, t / 0.55) ** 2 : HANG + (still ? 0 : Math.sin(time * 4) * 0.08), 0);
        m.rotation.y = still ? 0 : time;
      });
    },
  };
}

export function TimingCues({ ride }: { ride: RideRef }) {
  const { content } = useLanguage();
  const lanterns = useMemo(() => lanternCue(lanternTower(content.skills).rings), [content.skills]);
  const assembly = useMemo(() => assemblyCue(assemblyLine(content.experience)), [content.experience]);
  const sorting = useMemo(() => {
    const cue = sortingCue(), { x, z, turn } = sortingSpot(content.projects);
    cue.group.position.set(x, 0, z);
    cue.group.rotation.y = turn;
    return cue;
  }, [content.projects]);
  return (
    <>
      <Shown ride={ride} area="skills" game="lanterns" cue={lanterns} />
      <Shown ride={ride} area="experience" game="assembly" cue={assembly} />
      <Shown ride={ride} area="projects" game="sorting" cue={sorting} />
    </>
  );
}
