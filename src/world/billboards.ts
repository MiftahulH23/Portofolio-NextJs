import type { PortfolioContent } from "@/content/types";

export type BoardDesign = "profile" | "values" | "stack" | "terminal" | "stat" | "contact" | "timeline" | "process" | "browser" | "projects";
export interface BoardFace { design: BoardDesign; project?: string }
export interface BoardSpec { form: "wide" | "tall"; front: BoardFace; back: BoardFace }

/** The eight boards in the order they stand round the island. */
export const BOARDS: BoardSpec[] = [
  { form: "wide", front: { design: "profile" }, back: { design: "values" } },
  { form: "tall", front: { design: "stack" }, back: { design: "terminal" } },
  { form: "tall", front: { design: "stat" }, back: { design: "contact" } },
  { form: "wide", front: { design: "timeline" }, back: { design: "process" } },
  { form: "wide", front: { design: "browser", project: "sipresma" }, back: { design: "browser", project: "lps" } },
  { form: "tall", front: { design: "projects" }, back: { design: "terminal" } },
  { form: "wide", front: { design: "process" }, back: { design: "profile" } },
  { form: "tall", front: { design: "contact" }, back: { design: "stack" } },
];

export interface TimelineEntry { year: string; title: string; org: string; graduated?: boolean }

const firstYear = (s: string) => s.match(/\d{4}/)?.[0] ?? "";
const lastYear = (s: string) => s.match(/\d{4}/g)?.at(-1) ?? "";

export function yearsOf(duration: string): string {
  const a = firstYear(duration), b = lastYear(duration);
  return a && b && a !== b ? `${a} — ${b}` : a;
}

export function timelineEntries(c: PortfolioContent): TimelineEntry[] {
  const items: TimelineEntry[] = c.experience.map((e) => ({ year: firstYear(e.duration), title: e.position, org: e.company }));
  if (c.education.duration) items.push({ year: lastYear(c.education.duration), title: c.education.degree, org: c.education.institution, graduated: true });
  // Experience is listed newest first, so within one year a later index is the older role.
  const order = new Map(items.map((item, i) => [item, -i]));
  return items
    .filter((i) => i.year)
    .sort((a, b) => a.year.localeCompare(b.year) || order.get(a)! - order.get(b)!)
    .slice(-3);
}

export function resolveFace(face: BoardFace, c: PortfolioContent): BoardFace {
  switch (face.design) {
    case "browser": {
      const p = c.projects.find((x) => x.slug === face.project);
      return p?.github ? face : { design: "profile" };
    }
    case "stat":
      return c.education.gpa ? face : { design: "values" };
    case "timeline":
      return timelineEntries(c).length ? face : { design: "values" };
    case "projects":
      return c.projects.length ? face : { design: "values" };
    default:
      return face;
  }
}
