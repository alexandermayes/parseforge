"use client";

import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { ReportMeta } from "@/lib/wcl-types";
import { formatBossPercent, formatFightTime } from "@/lib/utils";

interface Props {
  fights: ReportMeta["fights"];
  selectedFightId: number | null;
  onSelect: (fightId: number) => void;
}

export default function FightSelector({ fights, selectedFightId, onSelect }: Props) {
  return (
    <Select
      value={selectedFightId?.toString() ?? ""}
      onValueChange={(v) => onSelect(parseInt(v, 10))}
    >
      <SelectTrigger className="w-full sm:w-64" aria-label="Fight">
        <SelectValue placeholder="Select a fight..." />
      </SelectTrigger>
      <SelectContent>
        {fights.map((f) => (
          <SelectItem key={f.id} value={f.id.toString()}>
            <span className="flex items-center gap-2">
              {f.kill ? (
                <span className="h-2 w-2 rounded-full bg-status-good" role="img" aria-label="Kill" />
              ) : (
                <span className="h-2 w-2 rounded-full bg-status-bad" role="img" aria-label="Wipe" />
              )}
              {f.name}
              <span className="text-muted-foreground text-xs">
                ({formatFightTime(f.duration)}
                {!f.kill && f.bossPercentage > 0
                  ? ` — ${formatBossPercent(f.bossPercentage)}`
                  : ""}
                )
              </span>
            </span>
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
