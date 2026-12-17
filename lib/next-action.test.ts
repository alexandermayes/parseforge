import { describe, expect, it } from "vitest";
import { isGap, nextAction } from "./next-action";
import type { AnalysisResult, ImprovementSuggestion } from "./wcl-types";

const suggestion = (over: Partial<ImprovementSuggestion>): ImprovementSuggestion => ({
  category: "gear",
  priority: "high",
  title: "",
  description: "",
  ...over,
});

const gap = suggestion({ category: "dps", title: "Significant DPS gap" });

function data(suggestions: ImprovementSuggestion[], missing: string[] = []) {
  return {
    suggestions,
    gear: {
      slots: missing.map((slotName, slot) => ({ slot, slotName, missingEnchant: true })),
      missingEnchants: missing.length,
    },
    casts: { casts: [], playerActiveTime: 18.94, topActiveTime: 43.6 },
  } as unknown as Pick<AnalysisResult, "suggestions" | "gear" | "casts">;
}

describe("nextAction", () => {
  it("names the slots the log shows without an enchant", () => {
    const action = nextAction(data([gap, suggestion({ title: "3 missing enchants" })], ["Feet", "Wrist", "Back"]));
    expect(action).toMatchObject({
      title: "Enchant your boots, bracers and cloak",
      section: "gear",
      linkLabel: "View gear",
    });
  });

  it("keeps a long list of slots out of the title", () => {
    const slots = ["Head", "Chest", "Legs", "Feet", "Wrist"];
    const action = nextAction(data([suggestion({ title: "5 missing enchants" })], slots));
    expect(action?.title).toBe("Enchant 5 more slots");
    expect(action?.detail).toContain("helm, chest, legs, boots and bracers");
  });

  it("skips a gap, which says how far behind but not what to change", () => {
    const food = suggestion({ category: "consumables", title: "No food buff detected", description: "Eat." });
    expect(nextAction(data([gap, food]))).toMatchObject({ title: "Eat before the pull", section: "buffs" });
    expect(isGap(suggestion({ category: "healing", title: "HPS gap behind top healers" }))).toBe(true);
  });

  it("says nothing when a gap is all there is", () => {
    expect(nextAction(data([gap]))).toBeNull();
    expect(nextAction(data([]))).toBeNull();
  });

  it("shows the measured casts", () => {
    const action = nextAction(data([suggestion({ category: "casts", title: "Low active time" })]));
    expect(action?.detail).toContain("You cast 18.9 times a minute. The top players average 43.6.");
  });

  it("uses the engine's own words for advice it doesn't reword", () => {
    const overheal = suggestion({ category: "healing", title: "High overheal", description: "45% vs 20%." });
    expect(nextAction(data([overheal]))).toMatchObject({ title: "High overheal", detail: "45% vs 20%." });
  });
});
