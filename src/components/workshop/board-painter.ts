import type { PortfolioContent, UiStrings } from "@/content";
import { type BoardFace, resolveFace, timelineEntries } from "@/world/billboards";
import { BOARD, type BoardForm, type BoardStyle } from "@/world/workshop/boards";
import { initials, terminalLines } from "../world/painters/billboard";
import type { Ctx } from "../world/painters/draw";

/** The smallest letters on a board, in metres, so they can be read from the road. */
export const TEXT = 0.45;
export type Measure = (text: string, size: number, weight: number, mono: boolean) => number;
type Ink = "main" | "soft" | "accent" | "paper";
/** One line of text; `y` is its baseline, measured in metres from the top of the board. */
export interface Line { text: string; x: number; y: number; size: number; weight: number; ink: Ink; mono: boolean; center: boolean }
type Mark = { kind: "disc"; x: number; y: number; r: number; ink: Ink } | { kind: "bar"; x: number; y: number; w: number; h: number; ink: Ink };
interface Sheet { lines: Line[]; marks: Mark[]; cut: string[] }
interface Look { ink?: Ink; weight?: number; max?: number; mono?: boolean; center?: boolean }

const strip = (url: string) => url.replace(/^https?:\/\/(www\.)?/, "").replace(/\/$/, "");

/** Lays a face out in metres, without drawing it. `cut` lists texts that didn't fit. */
export function boardSheet(wanted: BoardFace, form: BoardForm, content: PortfolioContent, ui: UiStrings, measure: Measure): Sheet {
  const face = resolveFace(wanted, content), { w } = BOARD[form], b = ui.world.boards, p = content.personal;
  const lines: Line[] = [], marks: Mark[] = [], cut: string[] = [], left = form === "wide" ? 0.55 : 0.42, inner = w - left * 2;
  /** Sets a text below `y`, smaller or on more lines if it must, and returns where it ends. Addresses may break at / and @. */
  const put = (text: string, x: number, y: number, width: number, size: number, { ink = "main", weight = 700, max = 1, mono = false, center = false }: Look = {}) => {
    const words = text.includes(" ") ? text.split(/(?<= )/) : text.split(/(?<=\/)|(?=@)/);
    const wrap = (s: number) => {
      const rows = [""];
      for (const word of words) {
        if (rows[rows.length - 1] && measure((rows[rows.length - 1] + word).trimEnd(), s, weight, mono) > width) rows.push("");
        rows[rows.length - 1] += word;
      }
      return rows.map((r) => r.trimEnd());
    };
    const fits = (rows: string[], s: number) => rows.length <= max && rows.every((r) => measure(r, s, weight, mono) <= width);
    let s = size, rows = wrap(s);
    while (!fits(rows, s) && s > TEXT) rows = wrap((s = Math.max(TEXT, s - 0.02)));
    if (!fits(rows, s)) cut.push(text);
    rows.slice(0, max).forEach((r, i) => lines.push({ text: r, x, y: y + s * (0.82 + i * 1.18), size: s, weight, ink, mono, center }));
    return y + s * 1.18 * Math.min(max, rows.length);
  };
  const title = (text: string, max = 1) => put(text, left, 0.42, inner, TEXT, { ink: "accent", weight: 800, max }) + 0.14;
  const bar = (x: number, y: number, wide: number, h: number, ink: Ink = "accent") => marks.push({ kind: "bar", x, y, w: wide, h, ink });
  const disc = (x: number, y: number, r: number, ink: Ink = "accent") => marks.push({ kind: "disc", x, y, r, ink });

  const draw: Record<BoardFace["design"], () => void> = {
    profile() {
      disc(2.1, 2.7, 1.45);
      put(initials(p.name), 2.1, 2.7 - 0.72, 2.4, 1.3, { ink: "paper", weight: 800, center: true });
      let y = put(p.headline, 4, 0.6, 5.5, 0.5, { ink: "accent", max: 2 });
      y = put(p.name, 4, y + 0.1, 5.5, 0.8, { weight: 800 });
      bar(4, y + 0.1, 1.2, 0.09);
      y = put(p.location, 4, y + 0.38, 5.5, 0.5, { ink: "soft" });
      put(b.available, 4, y + 0.12, 5.5, 0.48, { max: 2 });
    },
    values() {
      const top = title(b.valuesLabel) + 0.12;
      b.values.forEach(([name, text], i) => {
        const y = top + i * 1.32;
        if (i) bar(left, y - 0.14, inner, 0.03, "soft");
        put(name, left, y + 0.12, 3.1, 0.72, { ink: "accent", weight: 800 });
        put(text, 3.9, y, 5.5, 0.5, { max: 2 });
      });
    },
    stack() {
      const top = put(b.stackHeading, left, title(b.stackLabel), inner, 0.66, { weight: 800 }) + 0.25;
      content.highlightStack.slice(0, 8).forEach((name, i) => {
        bar(left, top + i * 0.67 + 0.13, 0.24, 0.24);
        put(name, left + 0.5, top + i * 0.67, inner - 0.5, 0.52);
      });
    },
    terminal() {
      // Two tools on a line are too small to read here; the board of tools lists them all.
      const tools = content.highlightStack.slice(0, 3).map((s) => ({ text: s.toLowerCase(), tone: "out" as const })), all = terminalLines(content);
      const from = all.findIndex((l) => l.text.startsWith("$ ls")) + 1, to = all.findIndex((l, i) => i > from && l.tone === "gap");
      let y = 0.55;
      for (const l of [...all.slice(0, from), ...tools, ...all.slice(to)]) {
        if (l.tone === "gap") y += 0.16;
        else y = put(l.text, left, y, inner, 0.47, { mono: true, ink: l.tone === "out" ? "main" : "accent" });
      }
    },
    stat() {
      const e = content.education;
      let y = put(e.gpa.toFixed(2), left, title(b.gpaLabel, 2), inner, 1.75, { ink: "accent", weight: 800 });
      y = put(`/ ${e.gpaMax.toFixed(2)}`, left, y - 0.1, inner, 0.56, { ink: "soft" }) + 0.2;
      bar(left, y, inner, 0.04, "soft");
      y = put(e.degree, left, y + 0.25, inner, 0.52, { weight: 800, max: 3 });
      put(e.institution, left, y + 0.15, inner, 0.48, { ink: "soft", max: 2 });
    },
    contact() {
      let y = put(b.contactHeading, left, title(b.contactLabel), inner, 0.66, { weight: 800 }) + 0.2;
      for (const [name, value] of [["Email", p.email], ["GitHub", strip(p.socials.github)], ["LinkedIn", strip(p.socials.linkedin)]]) {
        bar(left, y, inner, 0.03, "soft");
        y = put(value, left, put(name, left, y + 0.12, inner, TEXT, { ink: "accent", weight: 800 }), inner, 0.5, { max: 2 }) + 0.16;
      }
    },
    timeline() {
      const top = title(b.timelineLabel) + 0.04;
      let y = top, last = top;
      for (const e of timelineEntries(content)) {
        disc(2.86, y + 0.34, 0.18);
        put(e.year, left, y, 2, 0.7, { ink: "accent", weight: 800 });
        last = y;
        y = put(e.org, 3.35, put(e.graduated ? b.graduated : e.title, 3.35, y, 6.1, 0.5, { weight: 800, max: 2 }), 6.1, TEXT, { ink: "soft" }) + 0.09;
      }
      if (last > top) bar(2.83, top + 0.34, 0.06, last - top, "soft");
    },
    process() {
      const top = title(b.processLabel) + 0.35;
      content.process.slice(0, 4).forEach((s, i) => {
        const x = left + (i % 2) * (inner / 2), y = top + Math.floor(i / 2) * 1.75;
        disc(x + 0.62, y + 0.62, 0.62);
        put(String(i + 1), x + 0.62, y + 0.2, 1, 0.8, { ink: "paper", weight: 800, center: true });
        put(s.title, x + 1.5, y + 0.2, inner / 2 - 1.6, 0.76, { weight: 800 });
      });
    },
    browser() {
      const shown = content.projects.find((x) => x.slug === face.project)!;
      const y = put(shown.title, left, title(b.featured), inner, 0.56, { weight: 800, max: 2 });
      put(shown.description, left, y + 0.1, inner, 0.46, { ink: "soft", weight: 600, max: 5 });
    },
    projects() {
      put(String(content.projects.length), left, 0.3, 1.2, 1.3, { ink: "accent", weight: 800 });
      put(b.projectsHeading, left + 1.25, 0.5, inner - 1.25, 0.55, { weight: 800, max: 2 });
      let y = 1.8;
      for (const { title: name } of content.projects.slice(0, 4)) {
        bar(left, y, inner, 0.03, "soft");
        y = put(name, left, y + 0.08, inner, TEXT, { weight: 600, max: 3 }) + 0.08;
      }
    },
  };
  draw[face.design]();
  return { lines, marks, cut };
}

const ACCENTS = ["#a5372a", "#1f6b4c", "#83500d", "#23609a"];
const SHEET: Record<BoardStyle, { ground: string; main: string; soft: string; paper: string }> = {
  painted: { ground: "#f6ecd6", main: "#2b2320", soft: "#6a584a", paper: "#fff8ea" },
  blueprint: { ground: "#1a4674", main: "#ffffff", soft: "#c6dbf1", paper: "#1a4674" },
};

/** Paints a laid-out face on a canvas `w` by `h` pixels, inside a border with a row of bamboo shoots. */
export function paintBoard(g: Ctx, w: number, h: number, sheet: Sheet, form: BoardForm, style: BoardStyle, index: number, fonts: { display: string; mono: string }) {
  const k = w / BOARD[form].w, look = SHEET[style], accent = style === "blueprint" ? "#f7cf68" : ACCENTS[index % ACCENTS.length];
  const color = (ink: Ink) => (ink === "accent" ? accent : look[ink]);
  g.fillStyle = look.ground;
  g.fillRect(0, 0, w, h);
  if (style === "blueprint") {
    g.fillStyle = "rgba(255,255,255,.09)";
    for (let x = 0; x < w; x += k * 0.4) g.fillRect(x, 0, 1, h);
    for (let y = 0; y < h; y += k * 0.4) g.fillRect(0, y, w, 1);
  }
  g.strokeStyle = g.fillStyle = style === "blueprint" ? "#ffffff" : accent;
  g.lineWidth = k * 0.05;
  g.strokeRect(k * 0.12, k * 0.12, w - k * 0.24, h - k * 0.24);
  const shoots = Math.round(BOARD[form].w / 0.36), step = (w - k * 0.24) / shoots;
  for (let i = 0; i < shoots; i++) {
    const x = k * 0.12 + i * step, y = h - k * 0.12;
    g.beginPath();
    g.moveTo(x, y);
    g.lineTo(x + step / 2, y - k * 0.24);
    g.lineTo(x + step, y);
    g.fill();
  }
  for (const m of sheet.marks) {
    g.fillStyle = color(m.ink);
    g.beginPath();
    if (m.kind === "disc") g.arc(m.x * k, m.y * k, m.r * k, 0, Math.PI * 2);
    else g.rect(m.x * k, m.y * k, m.w * k, m.h * k);
    g.fill();
  }
  g.textBaseline = "alphabetic";
  for (const l of sheet.lines) {
    g.font = `${l.weight} ${l.size * k}px ${l.mono ? fonts.mono : fonts.display}`;
    g.textAlign = l.center ? "center" : "left";
    g.fillStyle = color(l.ink);
    g.fillText(l.text, l.x * k, l.y * k);
  }
}
