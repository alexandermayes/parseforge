/**
 * What the loader says while it works, one line after another. Each has to be
 * something that really is being worked out right then. Three at most: after
 * them it admits that it's slow. See `ForgeLoading`.
 */
export const LOADING_NOTES = {
  report: ["Reading every pull.", "Taking attendance.", "Working out what died, and what didn't."],
  raid: ["Counting flasks and food.", "Finding out who died first.", "Checking who forgot their enchants."],
  roster: ["Sorting tanks from healers.", "Adding up everyone's damage.", "Checking who came prepared."],
  player: ["Going through every cast.", "Checking flask, food and enchants.", "Picking the one thing to fix first."],
  audit: ["Inspecting everyone. Nobody move.", "Reading enchants slot by slot.", "Counting flasks and food."],
  guild: ["Sorting logs into raid nights.", "Counting kills.", "Matching logs of the same night."],
} as const satisfies Record<string, readonly string[]>;
