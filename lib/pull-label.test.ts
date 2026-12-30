import { describe, expect, it } from "vitest";
import { describePull, outcomeText, pullNumber } from "./pull-label";

const pulls = [
  { id: 9, name: "Lady Vashj", encounterID: 100628, kill: false, bossPercentage: 61.2, duration: 201_000 },
  { id: 12, name: "Lady Vashj", encounterID: 100628, kill: false, bossPercentage: 0, duration: 95_000 },
  { id: 14, name: "Lady Vashj", encounterID: 100628, kill: true, bossPercentage: 0.01, duration: 252_000 },
  { id: 21, name: "Al'ar", encounterID: 100730, kill: true, bossPercentage: 0, duration: 300_000 },
];

describe("pull labels", () => {
  it("numbers the tries at a boss in log order", () => {
    expect(pulls.map((p) => pullNumber(pulls, p.id))).toEqual([1, 2, 3, null]);
  });

  it("has no number for a pull that isn't in the log", () => {
    expect(pullNumber(pulls, 99)).toBeNull();
  });

  it("tells repeated pulls apart in text", () => {
    expect(describePull(pulls, pulls[0])).toBe("Pull 1 · Wipe at 61.2% · 3:21");
    expect(describePull(pulls, pulls[2])).toBe("Pull 3 · Kill · 4:12");
    expect(describePull(pulls, pulls[3])).toBe("Kill · 5:00");
  });

  it("doesn't claim a 0% wipe when the log has no boss health", () => {
    expect(outcomeText(pulls[1])).toBe("Wipe");
  });
});
