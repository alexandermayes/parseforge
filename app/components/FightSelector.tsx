"use client";

import {
  Select,
  SelectContent,
  SelectItem,
  SelectSeparator,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type { ReportMeta } from "@/lib/wcl-types";
import { describePull } from "@/lib/pull-label";

const ALL_KILLS = "kills";

interface Props {
  id: string;
  fights: ReportMeta["fights"];
  selectedFightId: number | null;
  onSelect: (fightId: number) => void;
  /** Adds every boss kill as a choice, where a view can show them together. */
  allKills?: { label: string; selected: boolean; onSelect: () => void };
}

export default function FightSelector({ id, fights, selectedFightId, onSelect, allKills }: Props) {
  return (
    <Select
      value={allKills?.selected ? ALL_KILLS : (selectedFightId?.toString() ?? "")}
      onValueChange={(v) => (v === ALL_KILLS ? allKills?.onSelect() : onSelect(Number(v)))}
    >
      <SelectTrigger id={id} className="w-full data-[size=default]:h-11 sm:data-[size=default]:h-10">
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
