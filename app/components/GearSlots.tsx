import { GEAR_SLOTS } from "@/lib/constants";
import { getGameVersion, type GameVersionId } from "@/lib/game-versions";
import GameIcon from "./GameIcon";

// The character pane, in the game's own layout: slot number, then icon.
const LEFT: [number, string][] = [
  [0, "head"],
  [1, "neck"],
  [2, "shoulder"],
  [14, "chest"],
  [4, "chest"],
  [8, "wrists"],
];
const RIGHT: [number, string][] = [
  [9, "hands"],
  [5, "waist"],
  [6, "legs"],
  [7, "feet"],
  [10, "finger"],
  [12, "trinket"],
];
const WEAPONS: [number, string][] = [
  [15, "mainhand"],
  [16, "offhand"],
  [17, "ranged"],
];

/**
 * Which slots the audit expects an enchant on, drawn as the character pane.
 * It reads the same list the audit does, so the picture can't drift from it.
 */
export default function GearSlots({
  gameVersion,
  newSlots = [],
}: {
  gameVersion: GameVersionId;
  /** Slots that couldn't be enchanted in older versions of the game. */
  newSlots?: readonly number[];
}) {
  const { enchantableSlots } = getGameVersion(gameVersion);
  const names = [...enchantableSlots].sort((a, b) => a - b).map((slot) => GEAR_SLOTS[slot]);

  const slot = ([id, icon]: [number, string], side: "left" | "right" | "bottom") => {
    const checked = enchantableSlots.has(id);
    return (
      <div
        key={id}
        className={`flex items-center gap-2 ${side === "right" ? "flex-row-reverse text-right" : side === "bottom" ? "flex-col text-center" : ""}`}
      >
        <GameIcon
          name={`inventoryslot_${icon}`}
          className={checked ? "size-9 border-gold-from! brightness-150" : "size-9 opacity-35"}
        />
        {checked && (
          <span className="text-xs leading-tight font-medium">
            {GEAR_SLOTS[id]}
            {newSlots.includes(id) && <span className="block text-status-info">New</span>}
          </span>
        )}
      </div>
    );
  };

  return (
    <figure className="surface-card p-4 sm:p-5">
      <div aria-hidden className="mx-auto max-w-80 space-y-4">
        <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2">
          <div className="space-y-1.5">{LEFT.map((s) => slot(s, "left"))}</div>
          <p className="text-center">
            <span className="block text-3xl font-semibold tabular-nums">{enchantableSlots.size}</span>
            <span className="block max-w-20 text-xs leading-snug text-muted-foreground">slots need an enchant</span>
          </p>
          <div className="space-y-1.5">{RIGHT.map((s) => slot(s, "right"))}</div>
        </div>
        <div className="flex items-start justify-center gap-4">{WEAPONS.map((s) => slot(s, "bottom"))}</div>
      </div>
      <figcaption className="sr-only">Slots checked for a missing enchant: {names.join(", ")}.</figcaption>
    </figure>
  );
}
