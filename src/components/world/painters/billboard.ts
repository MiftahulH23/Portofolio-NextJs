import type { PortfolioContent } from "@/content";

export const initials = (name: string) => name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0].toUpperCase()).join("");

export function splitWords(text: string, max: number): string[] {
  const out: string[] = [];
  let line = "";
  for (const word of text.split(" ")) {
    const t = line ? `${line} ${word}` : word;
    if (t.length > max && line) {
      out.push(line);
      line = word;
    } else line = t;
  }
  if (line) out.push(line);
  return out;
}

export function terminalLines(c: PortfolioContent): { text: string; tone: "cmd" | "out" | "ok" | "gap" }[] {
  const stack = c.highlightStack.slice(0, 4).map((s) => s.toLowerCase());
  return [
    { text: "$ whoami", tone: "cmd" },
    { text: c.personal.name.toLowerCase().replace(/\s+/g, "-"), tone: "out" },
    { text: "", tone: "gap" },
    { text: "$ cat role.txt", tone: "cmd" },
    ...splitWords(c.personal.headline.toLowerCase(), 16).map((t) => ({ text: t, tone: "out" as const })),
    { text: "", tone: "gap" },
    { text: "$ ls stack/", tone: "cmd" },
    { text: `${stack[0]}  ${stack[1]}`, tone: "out" },
    { text: `${stack[2]}  ${stack[3]}`, tone: "out" },
    { text: "", tone: "gap" },
    { text: "$ status --work", tone: "cmd" },
    { text: "available: true", tone: "ok" },
  ];
}
