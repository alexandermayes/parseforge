import { describe, it, expect } from "vitest";
import { formatBossPercent, formatOrdinal } from "./utils";

describe("formatOrdinal", () => {
  it.each([
    [1, "1st"],
    [2, "2nd"],
    [3, "3rd"],
    [4, "4th"],
    [11, "11th"],
    [12, "12th"],
    [13, "13th"],
    [91, "91st"],
    [100, "100th"],
    [0, "0th"],
  ])("reads %i as %s", (n, expected) => {
    expect(formatOrdinal(n)).toBe(expected);
  });
});

describe("formatBossPercent", () => {
  it("shows Warcraft Logs' 0-100 value as it stands, to one decimal", () => {
    expect(formatBossPercent(12.34)).toBe("12.3%");
    expect(formatBossPercent(40)).toBe("40%");
    expect(formatBossPercent(0.05)).toBe("0.1%");
  });
});
