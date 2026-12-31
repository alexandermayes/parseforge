import { ART } from "./game-art";
import { getGameVersion, type GameVersionId } from "./game-versions";
import type { AnalysisResult, ImprovementSuggestion } from "./wcl-types";

/**
 * What a link can open under a raider's result, in the order it is shown. The
 * timeline sits under the casts and is the one part fetched on request, so it
 * has a name of its own. Older links also say "dps" or "abilities", which are
 * both in the first one now.
 */
export const PLAYER_SECTIONS = ["damage", "gear", "talents", "buffs", "casts", "timeline"] as const;
export type PlayerSection = (typeof PLAYER_SECTIONS)[number];

export interface NextAction {
  title: string;
  /** Empty when the title says it all. */
  detail: string;
  /** The game icon for what it is about. */
  icon: string;
  /** Where the numbers behind it are. */
  section: PlayerSection;
  linkLabel: string;
}

const SECTION_FOR: Record<ImprovementSuggestion["category"], { section: PlayerSection; linkLabel: string }> = {
  dps: { section: "damage", linkLabel: "View damage" },
  hps: { section: "damage", linkLabel: "View healing" },
  healing: { section: "damage", linkLabel: "View healing" },
  gear: { section: "gear", linkLabel: "View gear" },
  consumables: { section: "buffs", linkLabel: "View buffs" },
  casts: { section: "casts", linkLabel: "View casts" },
};

/** Slot names the way a raider would say them. */
const SLOT_WORDS: Record<string, string> = {
  Head: "helm",
  Neck: "neck",
  Shoulder: "shoulders",
  Chest: "chest",
  Waist: "belt",
  Legs: "legs",
  Feet: "boots",
  Wrist: "bracers",
  Hands: "gloves",
  "Finger 1": "ring",
  "Finger 2": "other ring",
  Back: "cloak",
  "Main Hand": "main hand",
  "Off Hand": "off hand",
  "Ranged / Relic": "ranged weapon",
};

function joinWords(words: string[]): string {
  if (words.length < 2) return words.join("");
  return `${words.slice(0, -1).join(", ")} and ${words[words.length - 1]}`;
}

/**
 * A gap says how far behind a raider is, not what to change, so it belongs
 * beside the number rather than in the list of things to fix.
 */
export function isGap(suggestion: ImprovementSuggestion): boolean {
  return suggestion.category === "dps" || suggestion.category === "hps" || /\bgap\b/i.test(suggestion.title);
}

export function evidenceFor(suggestion: ImprovementSuggestion): Pick<NextAction, "section" | "linkLabel"> {
  return SECTION_FOR[suggestion.category];
}

/** A suggestion's title as an instruction, where the engine's names the problem. */
export function fixTitle({ category, title }: ImprovementSuggestion, gameVersion: GameVersionId): string {
  if (category === "consumables") {
    if (/flask/i.test(title)) {
      return `Use a flask or ${getGameVersion(gameVersion).splitsElixirs ? "both elixirs" : "an elixir"} before the pull`;
    }
    if (/food/i.test(title)) return "Eat before the pull";
    if (/weapon/i.test(title)) return "Put a buff on your weapon before the pull";
  }
  if (category === "casts" && /active time/i.test(title)) return "Keep casting";
  if (category === "healing" && /overheal/i.test(title)) return "Cut your overhealing";
  return title;
}

function fixIcon({ category, title }: ImprovementSuggestion): string {
  switch (category) {
    case "consumables":
      return /food/i.test(title) ? ART.food : /weapon/i.test(title) ? ART.weapon : ART.flask;
    case "gear":
      return ART.enchants;
    case "casts":
      return ART.casts;
    case "dps":
      return ART.damage;
    default:
      return ART.healing;
  }
}

/** A suggestion as an instruction, with this raider's own numbers where there are some. */
export function describeFix(
  suggestion: ImprovementSuggestion,
  { gear, casts, gameVersion }: Pick<AnalysisResult, "gear" | "casts" | "gameVersion">,
): NextAction {
  const fix = {
    title: fixTitle(suggestion, gameVersion),
    detail: suggestion.description,
    icon: fixIcon(suggestion),
    ...evidenceFor(suggestion),
  };

  if (suggestion.category === "gear") {
    const slots = gear.slots
      .filter((s) => s.missingEnchant)
      .map((s) => SLOT_WORDS[s.slotName] ?? s.slotName.toLowerCase());
    if (slots.length === 0) return fix;
    return {
      ...fix,
      title: slots.length <= 4 ? `Enchant your ${joinWords(slots)}` : `Enchant ${slots.length} more slots`,
      // Up to four fit in the title, which then says it all.
      detail: slots.length <= 4 ? "" : `Your ${joinWords(slots)}.`,
    };
  }
  if (suggestion.category === "casts") {
    return {
      ...fix,
      detail: `You cast ${casts.playerActiveTime.toFixed(1)} times a minute. The top players average ${casts.topActiveTime.toFixed(1)}. Move early for mechanics and fill the gaps.`,
    };
  }
  return fix;
}

/**
 * The one thing to change before the next pull. The analysis engine decides the
 * order; this only skips gaps. Null when nothing in the log can be fixed.
 */
export function nextAction(
  data: Pick<AnalysisResult, "suggestions" | "gear" | "casts" | "gameVersion">,
): NextAction | null {
  const first = data.suggestions.find((s) => !isGap(s));
  return first ? describeFix(first, data) : null;
}
