import { displayFont } from "@/app/fonts";
import { GEAR_SLOTS } from "@/lib/constants";
import { getGameVersion } from "@/lib/game-versions";
import { cn } from "@/lib/utils";
import GameSlot from "./GameSlot";

// The character pane, in the game's own order.
const LEFT = [0, 1, 2, 14, 4, 3, 18, 8];
const RIGHT = [9, 5, 6, 7, 10, 11, 12, 13];
const WEAPONS = [15, 16, 17];

// What is worn in each slot, by its icon on Wowhead.
const GEAR = {
  // The protection warrior's own gear on the example report's pull.
  tbc: {
    0: "inv_helmet_58",
    1: "inv_jewelry_necklace_ahnqiraj_03",
    2: "inv_shoulder_56",
    3: "inv_shirt_12",
    4: "inv_chest_plate20",
    5: "inv_belt_27",
    6: "inv_pants_plate_25",
    7: "inv_boots_plate_06",
    8: "inv_bracer_19",
    9: "inv_gauntlets_56",
    10: "inv_jewelry_ring_62",
    11: "inv_jewelry_ring_41",
    12: "inv_poison_mindnumbing",
    13: "inv_misc_pocketwatch_02",
    14: "inv_misc_cape_10",
    15: "inv_weapon_shortblade_42",
    16: "inv_shield_30",
    17: "inv_throwingknife_06",
    18: "inv_misc_tabardsummer02",
  },
  // Battlegear of Valor, with what Onyxia drops: her tooth, Sapphiron Drape,
  // Ring of Binding and Deathbringer. All of it is in WoW Forever.
  forever: {
    0: "inv_helmet_02",
    1: "inv_jewelry_necklace_09",
    2: "inv_shoulder_30",
    3: "inv_shirt_black_01",
    4: "inv_chest_plate03",
    5: "inv_belt_34",
    6: "inv_pants_04",
    7: "inv_boots_plate_03",
    8: "inv_bracer_18",
    9: "inv_gauntlets_26",
    10: "inv_jewelry_ring_13",
    11: "inv_jewelry_ring_18",
    12: "inv_misc_armorkit_09",
    13: "inv_jewelry_talisman_01",
    14: "inv_misc_cape_16",
    15: "inv_axe_09",
    16: "inv_shield_20",
    17: "inv_weapon_crossbow_04",
    18: "inv_shirt_guildtabard_01",
  },
} satisfies Record<string, Record<number, string>>;

const SIDE = {
  left: "flex-row",
  right: "flex-row-reverse text-right",
  bottom: "w-20 flex-col text-center",
};

/**
 * Which slots the audit expects an enchant on, drawn as the character pane with
 * those slots in gold. It reads the same list the audit does, so the picture
 * can't drift from it.
 */
export default function GearSlots({
  gameVersion,
  newSlots = [],
}: {
  gameVersion: keyof typeof GEAR;
  /** Slots that couldn't be enchanted in older versions of the game. */
  newSlots?: readonly number[];
}) {
  const { enchantableSlots } = getGameVersion(gameVersion);
  const gear: Record<number, string> = GEAR[gameVersion];
  const names = [...enchantableSlots].sort((a, b) => a - b).map((slot) => GEAR_SLOTS[slot]);

  const slot = (id: number, side: keyof typeof SIDE) => {
    const checked = enchantableSlots.has(id);
    return (
      <div key={id} className={`flex items-center gap-2 ${SIDE[side]}`}>
        <GameSlot
          icon={gear[id]}
          lit={checked}
          className={cn("[--slot:2.25rem] sm:[--slot:2.75rem]", !checked && "opacity-40 grayscale")}
        />
        {checked && (
          <span className="text-xs leading-tight font-medium sm:text-sm sm:leading-tight">
            {GEAR_SLOTS[id]}
            {newSlots.includes(id) && <span className="block text-status-info">New</span>}
          </span>
        )}
      </div>
    );
  };

  return (
    <figure className={cn(displayFont.variable, "panel max-sm:p-4")}>
      <div aria-hidden className="mx-auto max-w-md space-y-5">
        <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2">
          <div className="space-y-1.5">{LEFT.map((id) => slot(id, "left"))}</div>
          <p className="text-center">
            <span className="type-chapter block tabular-nums">{enchantableSlots.size}</span>
            <span className="mx-auto mt-2 block max-w-20 text-sm leading-snug text-muted-foreground">
              slots need an enchant
            </span>
          </p>
          <div className="space-y-1.5">{RIGHT.map((id) => slot(id, "right"))}</div>
        </div>
        <div className="flex items-start justify-center">{WEAPONS.map((id) => slot(id, "bottom"))}</div>
      </div>
      <figcaption className="sr-only">Slots checked for a missing enchant: {names.join(", ")}.</figcaption>
    </figure>
  );
}
