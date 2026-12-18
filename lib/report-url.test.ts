import { describe, it, expect } from "vitest";
import { withParams, readSelection, defaultFightId, lastFightId } from "./report-url";

const read = (search: string) => readSelection(new URLSearchParams(search));

describe("withParams", () => {
  // The bug this replaces: picking a raider made two writes, and the second one
  // read the address bar before the first had landed, so `source` was lost.
  it("applies a tab and a player in one write", () => {
    expect(withParams("?fight=23&source=12&tab=raid", { source: 21, tab: "player" })).toBe(
      "?fight=23&source=21&tab=player",
    );
  });

  it("keeps parameters it was not asked to change", () => {
    expect(withParams("?fight=23&ptab=gear&clatab=gear-issues", { tab: "cla" })).toBe(
      "?fight=23&ptab=gear&clatab=gear-issues&tab=cla",
    );
  });

  it("removes a parameter set to null", () => {
    expect(withParams("?fight=23&ref=discord&view=awards", { ref: null })).toBe("?fight=23&view=awards");
    expect(withParams("?ref=share", { ref: null })).toBe("");
  });

  it("keeps 0, which is a valid Warcraft Logs id", () => {
    expect(withParams("", { source: 0 })).toBe("?source=0");
  });
});

describe("readSelection", () => {
  it("opens a player link on the player tab and a bare link on the raid", () => {
    expect(read("fight=23&source=12")).toEqual({ tab: "player", fight: 23, source: 12 });
    expect(read("fight=23")).toEqual({ tab: "raid", fight: 23, source: null });
    expect(read("")).toEqual({ tab: "raid", fight: null, source: null });
  });

  it("lets a valid tab win over the presence of a source", () => {
    expect(read("source=12&tab=raid").tab).toBe("raid");
    expect(read("source=12&tab=cla").tab).toBe("cla");
  });

  it("ignores values that are not ids or tabs", () => {
    expect(read("fight=last&source=12abc&tab=nonsense")).toEqual({ tab: "raid", fight: null, source: null });
    expect(read("fight=-1&source=1.5")).toEqual({ tab: "raid", fight: null, source: null });
  });

  it("accepts 0", () => {
    expect(read("fight=0&source=0")).toEqual({ tab: "player", fight: 0, source: 0 });
  });
});

describe("defaultFightId", () => {
  it("prefers the first kill, then the first pull, then nothing", () => {
    expect(defaultFightId([{ id: 9, kill: false }, { id: 14, kill: true }, { id: 23, kill: true }])).toBe(14);
    expect(defaultFightId([{ id: 9, kill: false }, { id: 12, kill: false }])).toBe(9);
    expect(defaultFightId([])).toBeNull();
  });
});

describe("lastFightId", () => {
  it("is the latest pull, kill or wipe, in whatever order they come", () => {
    expect(lastFightId([{ id: 9 }, { id: 23 }, { id: 14 }])).toBe(23);
    expect(lastFightId([])).toBeNull();
  });
});
