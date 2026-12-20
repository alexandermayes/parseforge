import { describe, expect, it } from "vitest";
import { statScale } from "./stat-scale";

describe("statScale", () => {
  it("draws numbers of up to four characters at full size", () => {
    expect(statScale("7")).toBe(1);
    expect(statScale("439")).toBe(1);
    expect(statScale("4.1K")).toBe(1);
  });

  it("shrinks longer numbers so they never get wider than a four-character one", () => {
    for (const value of ["3,304", "12,345", "123,456"]) {
      expect(statScale(value)).toBeLessThan(1);
      expect(statScale(value) * value.length).toBeCloseTo(4, 1);
    }
  });

  it("doesn't blow up on an empty value", () => {
    expect(statScale("")).toBe(1);
  });
});
