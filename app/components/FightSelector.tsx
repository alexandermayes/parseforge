"use client";

import { Select, SelectContent, SelectItem, SelectSeparator, SelectTrigger, SelectValue } from "@/components/ui/select";
import type { ReportMeta } from "@/lib/wcl-types";
import { describePull } from "@/lib/pull-label";
import BossIcon from "./BossIcon";

const ALL_KILLS = "kills";

interface Props {
  /** Read out with the picked pull. Its icon says it to everyone else. */
  label: string;
  fights: ReportMeta["fights"];
  selectedFightId: number | null;
  onSelect: (fightId: number) => void;
  /** Adds every boss kill as a choice, where a view can show them together. */
  allKills?: { label: string; selected: boolean; onSelect: () => void };
}

export default function FightSelector({ label, fights, selectedFightId, onSelect, allKills }: Props) {
  return (
    <Select
      value={allKills?.selected ? ALL_KILLS : (selectedFightId?.toString() ?? "")}
      onValueChange={(v) => (v === ALL_KILLS ? allKills?.onSelect() : onSelect(Number(v)))}
    >
      <SelectTrigger aria-label={label} className="w-full data-[size=default]:h-11">
        <SelectValue placeholder="Pick a pull" />
      </SelectTrigger>
      <SelectContent position="popper">
        {allKills && (
          <>
            <SelectItem value={ALL_KILLS} className="min-h-10">
              {allKills.label}
            </SelectItem>
            <SelectSeparator />
          </>
        )}
        {fights.map((f) => (
          <SelectItem key={f.id} value={f.id.toString()} className="min-h-10">
            <BossIcon id={f.encounterID} size="sm" className="max-sm:in-data-[slot=select-value]:hidden" />
            <span className="min-w-0 truncate">
              {f.name}
              <span className={f.kill ? "ml-2 text-status-good" : "ml-2 text-muted-foreground"}>
                {describePull(fights, f)}
              </span>
            </span>
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
