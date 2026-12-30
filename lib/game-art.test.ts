import { describe, expect, it } from "vitest";
import {
  ART,
  bossIconUrl,
  bossPortraitUrl,
  buffIcon,
  classIcon,
  emptySlotIcon,
  iconName,
  itemQuality,
  mayHavePortrait,
  treeIcon,
} from "./game-art";

describe("bossPortraitUrl", () => {
  const slug = (boss: string) => bossPortraitUrl(boss).match(/ui-ej-boss-(.+)\.png$/)?.[1];

  it("names the file the way Wowhead does", () => {
    expect(slug("The Lurker Below")).toBe("the-lurker-below");
    expect(slug("Kael'thas Sunstrider")).toBe("kaelthas-sunstrider");
    expect(slug("Onyxia")).toBe("onyxia");
  });

  it("knows the fights Wowhead calls something else", () => {
    expect(slug("Opera Hall")).toBe("opera");
    expect(slug("The Illidari Council")).toBe("illidari-council");
  });
});

describe("bossIconUrl", () => {
  const file = (id: number) => bossIconUrl(id).split("/").at(-1);

  it("goes by the boss's own number, whichever game the log is from", () => {
    expect(file(3337)).toBe("3337-icon.jpg"); // Bandalar, only in WoW Forever
    expect(file(100624)).toBe("624-icon.jpg"); // The Lurker Below, in TBC Classic
    expect(file(251084)).toBe("1084-icon.jpg"); // Onyxia, in WoW Forever
    expect(file(1084)).toBe("1084-icon.jpg"); // Onyxia, in Classic
  });
});

describe("mayHavePortrait", () => {
  it("doesn't ask for a boss WoW Forever added", () => {
    expect(mayHavePortrait(3337)).toBe(false);
    expect(mayHavePortrait(3347)).toBe(false);
  });

  it("asks for the older bosses, Onyxia in WoW Forever included", () => {
    expect(mayHavePortrait(251084)).toBe(true);
    expect(mayHavePortrait(100624)).toBe(true);
  });
});

describe("itemQuality", () => {
  it("reads a raider's number and a ranked player's word as the same thing", () => {
    expect(itemQuality(4)).toBe("epic");
    expect(itemQuality("epic")).toBe("epic");
  });

  it("gives a plain frame to a quality it doesn't know", () => {
    expect(itemQuality(undefined)).toBeUndefined();
    expect(itemQuality(9)).toBeUndefined();
    expect(itemQuality("heirloom")).toBeUndefined();
  });
});

describe("icons", () => {
  it("takes a log's file name or an icon's own name", () => {
    expect(iconName("inv_helmet_19.jpg")).toBe("inv_helmet_19");
    expect(iconName("inv_helmet_19")).toBe("inv_helmet_19");
    expect(iconName(undefined)).toBe("");
  });

  it("always has something to show", () => {
    expect(classIcon("DeathKnight")).toBe("classicon_deathknight");
    expect(buffIcon("A buff from a later game")).toBe(ART.buffs);
    expect(treeIcon("Evoker", 0)).toBe(ART.talents);
    expect(treeIcon("Hunter", 7)).toBe(ART.talents);
    expect(emptySlotIcon(3)).toMatch(/^inventoryslot_/);
  });

  it("uses a picture for one thing only", () => {
    expect(new Set(Object.values(ART)).size).toBe(Object.keys(ART).length);
  });
});
