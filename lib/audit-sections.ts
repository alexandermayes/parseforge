import { ART } from "./game-art";

/** The audit's sections, in the order of its action bar. The keys are in links people have shared. */
export const AUDIT_SECTIONS = ["buffs", "gear-issues", "gear-listing", "class-buffs", "buff-comparison"] as const;
export type AuditSection = (typeof AUDIT_SECTIONS)[number];

export const AUDIT_SECTION: Record<AuditSection, { icon: string; label: string }> = {
  // "buffs" is in links people have shared, so the key stays.
  buffs: { icon: ART.flask, label: "Consumables" },
  "gear-issues": { icon: ART.enchants, label: "Gear issues" },
  "gear-listing": { icon: ART.gear, label: "All gear" },
  "class-buffs": { icon: ART.buffs, label: "Class buffs" },
  "buff-comparison": { icon: ART.kills, label: "Kill by kill" },
};
