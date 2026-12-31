import { describe, expect, it } from "vitest";
import { formatCompact } from "./format-compact";

describe("formatCompact", () => {
  it("shortens from a thousand up", () => {
    expect(formatCompact(438.6)).toBe("439");
    expect(formatCompact(4_120)).toBe("4.1K");
    expect(formatCompact(1_234_567)).toBe("1.2M");
  });
});
