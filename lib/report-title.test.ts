import { describe, it, expect } from "vitest";
import { reportHeadline, reportPageTitle, reportSubject } from "./report-title";

const report = { title: "Tuesday clear", zone: "Hyjal Summit", gameVersion: "forever" as const };

describe("report titles", () => {
  it("names the report and the game it came from", () => {
    expect(reportPageTitle(report)).toBe("Tuesday clear — WoW Forever Raid Analysis");
    expect(reportPageTitle({ ...report, gameVersion: "tbc" })).toBe(
      "Tuesday clear — TBC Classic Raid Analysis",
    );
  });

  it.each(["", "  ", "??", "..."])("uses the raid when the title is %j", (title) => {
    expect(reportHeadline({ ...report, title })).toBe("Hyjal Summit");
    expect(reportSubject({ ...report, title })).toBe("Hyjal Summit");
  });

  it("does not say the game's name twice for a dungeon report", () => {
    const dungeon = { ...report, title: "", zone: "WoW Forever" };
    expect(reportPageTitle(dungeon)).toBe("WoW Forever Log Analysis");
  });

  it("mentions the raid alongside a real title", () => {
    expect(reportSubject(report)).toBe("Tuesday clear in Hyjal Summit");
  });
});
