import { createElement, type ComponentProps } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

// next/font only exists once Next's compiler has rewritten it.
vi.mock("@/app/fonts", () => ({ displayFont: { variable: "font-var" } }));

import type { PerformanceGrade } from "@/lib/constants";
import BentoPanel from "./BentoPanel";
import GradeStamp from "./GradeStamp";
import PosterHeading from "./PosterHeading";
import Stage from "./Stage";
import StatHero from "./StatHero";

// Children go in createElement's third argument, which the props type can't see.
type PanelProps = ComponentProps<typeof BentoPanel>;

const GRADES: PerformanceGrade[] = ["S", "A", "B", "C", "D"];

describe("Stage", () => {
  it("is dark in either theme", () => {
    expect(renderToStaticMarkup(createElement(Stage, null, "x"))).toMatch(/class="dark stage"/);
  });

  it("takes its light from a class colour, and none without one", () => {
    expect(renderToStaticMarkup(createElement(Stage, { glow: "var(--class-hunter)" }))).toContain(
      "--stage-glow:var(--class-hunter)",
    );
    expect(renderToStaticMarkup(createElement(Stage))).not.toContain("--stage-glow");
  });
});

describe("GradeStamp", () => {
  it("says its grade, because neither the metal nor the drawn letter can be heard", () => {
    for (const grade of GRADES) {
      expect(renderToStaticMarkup(createElement(GradeStamp, { grade }))).toContain(`aria-label="Grade ${grade}"`);
    }
  });

  it("gives the S an edge the A doesn't have, since both are gold", () => {
    const [s, a] = (["S", "A"] as const).map((grade) => renderToStaticMarkup(createElement(GradeStamp, { grade })));
    expect(s).toContain("metal-gold");
    expect(a).toContain("metal-gold");
    expect(s).toContain("<path");
    expect(a).not.toContain("<path");
  });

  it("gives two stamps on a page their own gradients", () => {
    const html = renderToStaticMarkup(
      createElement("div", null, createElement(GradeStamp, { grade: "A" }), createElement(GradeStamp, { grade: "D" })),
    );
    const ids = [...html.matchAll(/<linearGradient id="([^"]+)"/g)].map((m) => m[1]);
    expect(new Set(ids).size).toBe(2);
    for (const id of ids) expect(html).toContain(`url(#${id})`);
  });
});

describe("StatHero", () => {
  it("reads as the number and its unit", () => {
    const html = renderToStaticMarkup(createElement(StatHero, { value: "439", unit: "DPS" }));
    expect(html.replace(/<[^>]+>/g, "")).toBe("439 DPS");
  });
});

describe("display type", () => {
  it("carries its own font, so no page has to remember to", () => {
    const pieces = [
      createElement(PosterHeading, null, "x"),
      createElement(StatHero, { value: "1", unit: "DPS" }),
      createElement(GradeStamp, { grade: "B" }),
      createElement(BentoPanel, { title: "x" } as PanelProps, "y"),
    ];
    for (const piece of pieces) expect(renderToStaticMarkup(piece)).toContain("font-var");
  });
});

describe("BentoPanel", () => {
  it("is named by its title and links with a real anchor", () => {
    const html = renderToStaticMarkup(
      createElement(
        BentoPanel,
        { title: "Whose pull was it?", action: { href: "/guides", label: "Open" } } as PanelProps,
        "x",
      ),
    );
    const id = html.match(/aria-labelledby="([^"]+)"/)?.[1];
    expect(html).toContain(`<h2 id="${id}"`);
    expect(html).toMatch(/<a [^>]*href="\/guides"/);
  });
});
