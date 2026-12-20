import { describe, expect, it } from "vitest";
import { ART, bossPortraitUrl, buffIcon, classIcon, emptySlotIcon, iconName, itemQuality, treeIcon } from "./game-art";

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
