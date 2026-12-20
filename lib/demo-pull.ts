import type { PerformanceGrade } from "./constants";
import { DEMO_REPORT } from "./demo-report";

/**
 * What ParseForge says about the example report's pull (`DEMO_REPORT`), for the
 * home page. Raiders go by class: the page is no place to name them.
 *
 * `lib/demo-pull.test.ts` runs the engines on the recorded pull and fails if the
 * DPS, the healing or the awards here stop matching it. What depends
 * on other people's parses (percentile, gap, scores and grades) was read off the
 * live report on 19 December 2026.
 * Change `DEMO_REPORT` and all of this has to be read again.
 */
export const DEMO_BOSS = "The Lurker Below";

export interface DemoRaider {
  /** Their number in the log, which opens the report on them. */
  source: number;
  className: string;
  spec: string;
  perSecond: number;
  unit: "DPS" | "HPS";
  /** Warcraft Logs' ranking of the parse. */
  percentile: number;
  /** How far under the median of the top 100, in percent. */
  gap: number;
  /** ParseForge's own score for prep and play. */
  score: number;
  grade: PerformanceGrade;
  /** What `nextAction` puts first. */
  fix: string;
}

/** Bronze, silver and gold, so the stage shows what a grade looks like. */
export const DEMO_RAIDERS: readonly DemoRaider[] = [
  {
    source: DEMO_REPORT.source,
    className: "Hunter",
    spec: "Beast Mastery",
    perSecond: 439,
    unit: "DPS",
    percentile: 4,
    gap: 87,
    score: 47,
    grade: "C",
    fix: "Use a flask or both elixirs before the pull",
  },
  {
    source: 21,
    className: "Priest",
    spec: "Holy",
    perSecond: 671,
    unit: "HPS",
    percentile: 18,
    gap: 73,
    score: 67,
    grade: "B",
    fix: "Enchant your cloak",
  },
  {
    source: 4,
    className: "Druid",
    spec: "Feral",
    perSecond: 758,
    unit: "DPS",
    percentile: 36,
    gap: 69,
    score: 82,
    grade: "A",
    fix: "Keep casting",
  },
];

/** What the Hunter's grade is made of. */
export const DEMO_GRADES: readonly { icon: string; label: string; grade: PerformanceGrade }[] = [
  { icon: "ability_rogue_sprint", label: "Casts per minute", grade: "C" },
  { icon: "inv_enchant_formulasuperior_01", label: "Enchants", grade: "B" },
  { icon: "inv_alchemy_endlessflask_06", label: "Flask and food", grade: "C" },
  { icon: "inv_misc_book_11", label: "Talents", grade: "A" },
  { icon: "inv_chest_plate16", label: "Gear", grade: "D" },
];

/** Five of the pull's six awards, with the winner's class when there is one winner. */
export const DEMO_AWARDS: readonly {
  icon: string;
  title: string;
  winners: number;
  className?: string;
  stat: string;
}[] = [
  { icon: "ability_dualwield", title: "Meter Lord", winners: 1, className: "Warrior", stat: "899 dps" },
  { icon: "spell_holy_flashheal", title: "Triage Master", winners: 1, className: "Priest", stat: "671 hps" },
  { icon: "inv_alchemy_endlessflask_06", title: "Flaskless Wonder", winners: 10, stat: "no flask" },
  { icon: "inv_misc_pocketwatch_01", title: "GCD Tourist", winners: 1, className: "Priest", stat: "56.5% active" },
  { icon: "spell_fire_fire", title: "Standing in the Fire", winners: 1, className: "Druid", stat: "87.2K taken" },
];
