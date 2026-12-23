import { expect, test } from "vitest";
import { TALKERS } from "@/world/workshop/talks";
import { en } from "./en";
import { id } from "./id";
import { talks } from "./talks";

test("everybody has one to three things to say, as many in both languages", () => {
  for (const who of TALKERS) {
    const a = talks.en[who], b = talks.id[who];
    expect(a.lines.length).toBeGreaterThanOrEqual(1);
    expect(a.lines.length).toBeLessThanOrEqual(3);
    expect(b.lines).toHaveLength(a.lines.length);
    expect(b.opens).toEqual(a.opens);
    for (const t of [a, b]) for (const s of [t.who, ...t.lines]) expect(s.trim()).not.toBe("");
  }
});

test("what they tell is still in the portfolio", () => {
  for (const [c, t] of [[en, talks.en], [id, talks.id]] as const) {
    const said = (who: (typeof TALKERS)[number]) => t[who].lines.join(" "), project = (slug: string) => c.projects.find((p) => p.slug === slug)!;
    for (const who of TALKERS) {
      const { opens } = t[who];
      if (opens && "project" in opens) expect(project(opens.project), who).toBeDefined();
    }
    expect(project("esteh-scm").title).toContain("Es Teh Indonesia");
    expect(project("esteh-scm").technologies).toEqual(expect.arrayContaining(["React.js", "Node.js", "Express.js", "MongoDB"]));
    expect(project("sipresma").image).toContain("prestasi-mahasiswa");
    expect(said("student")).toContain(c.education.institution);
    expect(said("student")).toMatch(c.education.gpa === 3.8 ? /3[.,]80/ : /never/);
    expect(c.experience.map((e) => e.company).filter((n) => n === "Politeknik Caltex Riau").length).toBeGreaterThan(1);
    expect(c.personal.location).toContain("Riau");
    expect(said("harvester")).toContain("Riau");
    const job = c.experience[0];
    expect(job.company).toBe("Politeknik Caltex Riau");
    expect(job.duration).toMatch(/(Oct|Okt) 2026 — (Present|Sekarang)/);
    expect(said("harvester")).toContain(job.position);
    expect(said("harvester")).toContain(job.company);
    expect(said("harvester")).toMatch(/(October|Oktober) 2026/);
    expect(c.process.map((p) => p.title)).toEqual(["Discover", "Design", "Build", "Ship"]);
    const bank = c.experience.find((e) => e.company.includes("Bank Riau Kepri Syariah"))!;
    expect(bank.duration).toMatch(/Feb 2024 — Jun 2024/);
    expect(bank.achievements.join(" ")).toContain("Laravel & MySQL");
  }
});
