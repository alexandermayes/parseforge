"use client";

import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { classColor } from "@/lib/constants";
import { classIcon } from "@/lib/game-art";
import { spacedName } from "@/lib/utils";
import GameSlot from "./GameSlot";

interface PlayerEntry {
  id: number;
  name: string;
  type: string;
}

interface Props {
  /** Read out with the picked raider. Their class icon says it to everyone else. */
  label: string;
  players: PlayerEntry[];
  selectedSourceId: number | null;
  onSelect: (sourceId: number) => void;
}

function RaiderName({ player }: { player: PlayerEntry }) {
  return (
    <>
      <GameSlot size="sm" icon={classIcon(player.type)} className="max-sm:in-data-[slot=select-value]:hidden" />
      <span className="min-w-0 truncate">
        <span className="font-medium" style={{ color: classColor(player.type) }}>
          {player.name}
        </span>
        <span className="ml-2 text-muted-foreground">{spacedName(player.type)}</span>
      </span>
    </>
  );
}

export default function PlayerSelector({ label, players, selectedSourceId, onSelect }: Props) {
  // An id outside the list would leave the field blank instead of asking.
  const picked = players.find((p) => p.id === selectedSourceId);

  const byName = [...players].sort((a, b) => a.name.localeCompare(b.name));

  return (
    <Select value={picked ? String(picked.id) : ""} onValueChange={(v) => onSelect(Number(v))}>
      <SelectTrigger aria-label={label} className="w-full data-[size=default]:h-11">
        {/* Written out here, because the list it would copy from isn't in the server's HTML. */}
        <SelectValue placeholder="Pick a raider">{picked && <RaiderName player={picked} />}</SelectValue>
      </SelectTrigger>
      <SelectContent position="popper">
        {byName.map((p) => (
          <SelectItem key={p.id} value={p.id.toString()} className="min-h-10">
            <RaiderName player={p} />
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
