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
import { LOADING_NOTES } from "@/lib/loading-notes";
import LogGuide from "@/app/guides/how-to-analyze-wow-classic-logs/page";
import BentoPanel from "./BentoPanel";
import BossIcon from "./BossIcon";
import BossPortrait from "./BossPortrait";
import FightSelector from "./FightSelector";
import ForgeLoading from "./ForgeLoading";
import GameSlot from "./GameSlot";
import GradeStamp from "./GradeStamp";
import PlayerStage from "./PlayerStage";
import PosterHeading from "./PosterHeading";
import RaidStage from "./RaidStage";
import ReportLoading, { loadingScreen } from "./ReportLoading";
import RollingStat from "./RollingStat";
import { RaiderGridSkeleton, RaidFramesSkeleton, RosterSkeleton } from "./Skeletons";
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

describe("the loader", () => {
  // Children go in createElement's third argument, which the props type can't see.
  type LoadingProps = ComponentProps<typeof ForgeLoading>;
  const html = renderToStaticMarkup(
    createElement(ForgeLoading, { notes: LOADING_NOTES.raid } as unknown as LoadingProps, "Loading the raid."),
  );

  it("tells a screen reader what is loading, and nothing about the hammer", () => {
    expect(html).toMatch(/<p role="status"[^>]*>Loading the raid\.<\/p>/);
    expect(html).toMatch(/<span aria-hidden="true" class="forge-loader/);
    expect(html).toMatch(/<p aria-hidden="true"[^>]*>Counting flasks and food\.<\/p>/);
  });

  it("has a few lines for every wait, each short enough for a phone", () => {
    for (const notes of Object.values(LOADING_NOTES)) {
      expect(notes.length).toBeLessThanOrEqual(3);
      for (const note of notes) expect(note).toMatch(/^[A-Z].{8,45}\.$/);
    }
  });

  it("keeps the metal glowing for someone who asks for less motion, and moves nothing", () => {
    const rule = readFileSync("app/globals.css", "utf8").split("@media (prefers-reduced-motion: reduce)")[1];
    expect(rule).toMatch(/\.forge-loader-heat \{\s*animation: forge-breathe/);
    expect(rule).not.toMatch(/forge-(strike|spark|hit)/);
  });
});

describe("a report on its way", () => {
  const raiders = [
    { id: 1, name: "Ninthstalker", type: "Hunter", icon: "Hunter-BeastMastery" },
    { id: 2, name: "Warark", type: "Priest" },
  ];

  it("shows who was there as soon as that is known", () => {
    for (const skeleton of [RosterSkeleton, RaiderGridSkeleton, RaidFramesSkeleton]) {
      const html = renderToStaticMarkup(createElement(skeleton, { raiders, size: 25 }));
      expect(html).toContain("Ninthstalker");
      expect(html).toContain("Warark");
    }
    expect(renderToStaticMarkup(createElement(RaiderGridSkeleton, { raiders }))).toContain("Beast Mastery Hunter");
  });

  it("keeps a place for each of them until then", () => {
    const shimmers = (size: number) =>
      renderToStaticMarkup(createElement(RaidFramesSkeleton, { size })).split("animate-shimmer").length - 1;
    expect(shimmers(1)).toBeGreaterThan(0);
    expect(shimmers(25)).toBe(25 * shimmers(1));
  });

  it("has the report's three tabs in place, and no ads", () => {
    const html = renderToStaticMarkup(createElement(ReportLoading));
    for (const tab of ["Raid", "Player", "Buff &amp; gear audit"]) expect(html).toContain(`>${tab}</span>`);
    expect(html).not.toContain("adsbygoogle");
  });

  it("opens on the screen the link asks for, with its tab marked", () => {
    expect(loadingScreen({ tab: "raid", source: 12 })).toBe("raid");
    expect(loadingScreen({ tab: "player", source: null })).toBe("picker");
    expect(loadingScreen({ tab: "player", source: 12 })).toBe("player");
    expect(loadingScreen({ tab: "cla", source: null })).toBe("cla");

    const screen = (props: ComponentProps<typeof ReportLoading>) =>
      renderToStaticMarkup(createElement(ReportLoading, props));
    expect(screen({})).toContain("Roster");
    expect(screen({ tab: "player" })).toContain("Pick a raider");
    expect(screen({ tab: "player", source: 12 })).not.toContain("Pick a raider");
    expect(screen({ tab: "cla" })).toMatch(/data-state="active"[^>]*>Buff &amp; gear audit<\/span>/);
    for (const props of [{}, { tab: "player" }, { tab: "player", source: 12 }, { tab: "cla" }] as const) {
      // One loader a screen, and one line for a screen reader.
      expect(screen(props).split('role="status"').length - 1).toBe(1);
    }
  });

  it("fades a result in for someone who asks for less motion, and moves nothing", () => {
    const css = readFileSync("app/globals.css", "utf8");
    const reduced = css.split("@media (prefers-reduced-motion: reduce)")[1];
    expect(reduced).toMatch(/\.arrive > [^{]+\{\s*animation: switch-still/);
    const still = css.match(/@keyframes switch-still \{[^@]+/)?.[0] ?? "";
    expect(still).toContain("opacity");
    expect(still).not.toMatch(/translate|scale|transform/);
  });

  it("names the picked pull in the server's HTML, not only once the page's scripts have run", () => {
    const fights = [{ id: 23, name: "The Lurker Below", encounterID: 100624, kill: true, startTime: 0, endTime: 346000 }];
    const props = { label: "Pull", fights, selectedFightId: 23, onSelect: () => {} };
    const html = renderToStaticMarkup(
      createElement(FightSelector, props as unknown as ComponentProps<typeof FightSelector>),
    );
    expect(html).toContain("The Lurker Below");
  });
});

describe("reduced motion", () => {
  it("turns transitions off, since a near-zero one shows two results mixed while they swap", () => {
    const rule = readFileSync("app/globals.css", "utf8").split("@media (prefers-reduced-motion: reduce)")[1];
    expect(rule).toContain("transition-property: none !important");
    expect(rule).not.toContain("transition-duration");
  });
});
