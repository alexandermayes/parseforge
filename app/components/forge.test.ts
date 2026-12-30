import { readFileSync } from "node:fs";
import { createElement, type ComponentProps } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

// next/font only exists once Next's compiler has rewritten it.
vi.mock("@/app/fonts", () => ({ displayFont: { variable: "font-var" } }));
vi.mock("next/navigation", () => ({ useRouter: () => ({}) }));

import type { PerformanceGrade } from "@/lib/constants";
import { ART } from "@/lib/game-art";
import { GUIDES, LOG_GUIDE_ICONS } from "@/lib/guides";
import LogGuide from "@/app/guides/how-to-analyze-wow-classic-logs/page";
import BentoPanel from "./BentoPanel";
import BossIcon from "./BossIcon";
import BossPortrait from "./BossPortrait";
import GameSlot from "./GameSlot";
import GradeStamp from "./GradeStamp";
import PlayerStage from "./PlayerStage";
import PosterHeading from "./PosterHeading";
import RaidStage from "./RaidStage";
import RollingStat from "./RollingStat";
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
  it("says its grade, because a picture of a letter can't be heard", () => {
    for (const grade of GRADES) {
      expect(renderToStaticMarkup(createElement(GradeStamp, { grade }))).toContain(`alt="Grade ${grade}"`);
    }
  });

  it("has a coin of its own for every grade", () => {
    for (const grade of GRADES) {
      expect(renderToStaticMarkup(createElement(GradeStamp, { grade }))).toContain(`grade-${grade.toLowerCase()}.png`);
    }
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
      createElement(BentoPanel, { title: "x" } as PanelProps, "y"),
    ];
    for (const piece of pieces) expect(renderToStaticMarkup(piece)).toContain("font-var");
  });
});

describe("BentoPanel", () => {
  it("is named by its title and keeps its link", () => {
    const html = renderToStaticMarkup(
      createElement(
        BentoPanel,
        { title: "Who was missing what?", action: createElement("a", { href: "/guides" }, "Open") } as PanelProps,
        "x",
      ),
    );
    const id = html.match(/aria-labelledby="([^"]+)"/)?.[1];
    expect(html).toContain(`<h2 id="${id}"`);
    expect(html).toMatch(/<a [^>]*href="\/guides"/);
  });
});

describe("RollingStat", () => {
  it("has the real number in the HTML the first time", () => {
    const html = renderToStaticMarkup(createElement(RollingStat, { value: 3304, from: null, unit: "DPS" }));
    expect(html.replace(/<[^>]+>/g, "")).toBe("3,304 DPS");
  });
});

describe("a stage before its result", () => {
  const fight = { id: 23, name: "The Lurker Below", encounterID: 100624, kill: true, bossPercentage: 0, duration: 346_000 };

  it("already says whose it is, in capitals, and which pull", () => {
    const raider = { name: "Samkin", type: "Hunter", icon: "Hunter-BeastMastery" };
    const html = renderToStaticMarkup(
      createElement(PlayerStage, { raider, fight } as ComponentProps<typeof PlayerStage>),
    );
    for (const part of ["Samkin", "Beast Mastery Hunter", "The Lurker Below", "5:46"]) expect(html).toContain(part);
  });

  it("lights a kill and not a wipe", () => {
    const stage = (kill: boolean) =>
      renderToStaticMarkup(createElement(RaidStage, { fight: { ...fight, kill, bossPercentage: kill ? 0 : 7.2 } }));
    expect(stage(true)).toContain("--stage-glow");
    expect(stage(false)).not.toContain("--stage-glow");
    expect(stage(false)).toContain("Wipe at 7.2%");
  });
});

describe("a boss's picture", () => {
  const portrait = (name: string, encounterID: number) =>
    renderToStaticMarkup(createElement(BossPortrait, { boss: { name, encounterID } }));

  it("is the portrait where the journal has one, and the icon where it doesn't", () => {
    expect(portrait("The Lurker Below", 100624)).toContain("ui-ej-boss-the-lurker-below.png");
    expect(portrait("Bandalar, Summit Guardian", 3337)).toContain("bosses/3337-icon.jpg");
  });

  it("is a skull for something that isn't a boss, never an empty slot", () => {
    expect(renderToStaticMarkup(createElement(BossIcon, { id: 0 }))).toContain(`/large/${ART.boss}.jpg`);
  });
});

describe("GameSlot", () => {
  it("is decoration, because an icon's name means nothing out loud", () => {
    const html = renderToStaticMarkup(createElement(GameSlot, { icon: "inv_scroll_07", hotkey: 3 }));
    expect(html).toMatch(/^<span aria-hidden="true"/);
    expect(html).toContain('alt=""');
    expect(html).toContain("/large/inv_scroll_07.jpg");
  });

  it("carries its state where the stylesheet looks for it, and nothing when it has none", () => {
    const slot = (props: Partial<ComponentProps<typeof GameSlot>>) =>
      renderToStaticMarkup(createElement(GameSlot, { icon: "inv_helmet_19", ...props }));
    expect(slot({ quality: "rare" })).toContain('data-quality="rare"');
    expect(slot({ dim: true })).toContain("data-dim");
    expect(slot({ cooldown: true })).toContain("data-cooldown");
    expect(slot({})).not.toMatch(/data-(quality|dim|cooldown|lit)/);
  });
});

describe("a guide's action bar", () => {
  const html = renderToStaticMarkup(createElement(LogGuide));
  const bar = html.match(/<nav aria-label="On this page"[\s\S]*?<\/nav>/)?.[0] ?? "";

  it("jumps to a section that exists, for every slot on it", () => {
    const targets = [...bar.matchAll(/href="#([^"]+)"/g)].map((m) => m[1]);
    expect(targets).toEqual([...LOG_GUIDE_ICONS.map((_, i) => `step-${i + 1}`), "what-to-fix-first"]);
    for (const id of targets) expect(html).toContain(`<section id="${id}"`);
  });

  it("names every slot for a screen reader, since a phone shows only the icons", () => {
    expect(bar).toContain("Read your DPS or HPS");
    expect(bar.match(/class="sr-only /g)).toHaveLength(LOG_GUIDE_ICONS.length + 1);
  });

  it("shows a different icon for each guide in the list", () => {
    expect(new Set(GUIDES.map((g) => g.icon)).size).toBe(GUIDES.length);
  });
});

describe("reduced motion", () => {
  it("turns transitions off, since a near-zero one shows two results mixed while they swap", () => {
    const rule = readFileSync("app/globals.css", "utf8").split("@media (prefers-reduced-motion: reduce)")[1];
    expect(rule).toContain("transition-property: none !important");
    expect(rule).not.toContain("transition-duration");
  });
});
