"use client";

import { useMemo, useState } from "react";
import type { CLAPlayerResult, CLAGearIssue, GearIssueSeverity } from "@/lib/cla-types";
import { useWowheadTooltips } from "@/lib/use-wowhead";
import { getGameVersion, type GameVersionId } from "@/lib/game-versions";
import ItemLink, { GemLinks } from "./ItemLink";
import PlayerAccordionRow, { AccordionList } from "./PlayerAccordionRow";

const SEVERITIES: GearIssueSeverity[] = ["error", "warning", "info"];
const SEVERITY: Record<GearIssueSeverity, { label: string; text: string }> = {
  error: { label: "Critical", text: "text-status-bad" },
  warning: { label: "Warning", text: "text-status-warn" },
  info: { label: "Note", text: "text-muted-foreground" },
};

const bySeverity = (a: CLAGearIssue, b: CLAGearIssue) =>
  SEVERITIES.indexOf(a.severity) - SEVERITIES.indexOf(b.severity);

interface Props {
  players: CLAPlayerResult[];
  gameVersion: GameVersionId;
}

export function CLAGearIssuesView({ players, gameVersion }: Props) {
  const [expandedPlayer, setExpandedPlayer] = useState<number | null>(null);
  useWowheadTooltips([players, expandedPlayer]);

  const withIssues = useMemo(
    () =>
      players
        .filter((p) => p.gearIssues.length > 0)
        .map((p) => ({ ...p, gearIssues: [...p.gearIssues].sort(bySeverity) }))
        // The worst issue first, then whoever has the most of them.
        .sort((a, b) => bySeverity(a.gearIssues[0], b.gearIssues[0]) || b.gearIssues.length - a.gearIssues.length),
    [players],
  );

  if (!players.some((p) => p.gearSnapshot.some((s) => s.itemId > 0))) {
    return <p className="text-sm text-muted-foreground">This log doesn&apos;t record anyone&apos;s gear.</p>;
  }
  if (withIssues.length === 0) {
    return (
      <p className="text-sm text-muted-foreground">
        Everyone&apos;s enchants{getGameVersion(gameVersion).hasGems && " and gems"} are in order.
      </p>
    );
  }

  return (
    <div className="space-y-3">
      <p className="text-sm text-muted-foreground">
        {withIssues.length} of {players.length} raiders have something to fix, worst first.
      </p>
      <AccordionList>
        {withIssues.map((player) => {
          const expanded = expandedPlayer === player.sourceId;
          return (
            <PlayerAccordionRow
              key={player.sourceId}
              name={player.name}
              className={player.className}
              spec={player.spec}
              isExpanded={expanded}
              onToggle={() => setExpandedPlayer(expanded ? null : player.sourceId)}
              summary={SEVERITIES.map((severity) => {
                const slots = player.gearIssues.filter((i) => i.severity === severity).map((i) => i.slotName);
                if (slots.length === 0) return null;
                return (
                  <span key={severity} className="block">
                    <span className={`font-medium ${SEVERITY[severity].text}`}>{SEVERITY[severity].label}:</span>{" "}
                    {[...new Set(slots)].join(", ")}
                  </span>
                );
              })}
            >
              <ul className="divide-y divide-border text-sm">
                {player.gearIssues.map((issue, i) => (
                  <li key={`${issue.slotIndex}-${issue.issueType}-${i}`} className="space-y-0.5 py-2.5">
                    <p>
                      <span className="text-muted-foreground">{issue.slotName}</span>{" "}
                      {issue.itemId > 0 && (
                        <ItemLink
                          id={issue.itemId}
                          name={issue.itemName}
                          gameVersion={gameVersion}
                          className="font-medium"
                        />
                      )}
                    </p>
                    <p>
                      <span className={`font-medium ${SEVERITY[issue.severity].text}`}>
                        {SEVERITY[issue.severity].label}:
                      </span>{" "}
                      {issue.description}
                    </p>
                  </li>
                ))}
              </ul>
            </PlayerAccordionRow>
          );
        })}
      </AccordionList>
    </div>
  );
}

export function CLAGearListing({ players, gameVersion }: Props) {
  const [expandedPlayer, setExpandedPlayer] = useState<number | null>(null);
  useWowheadTooltips([expandedPlayer]);

  if (players.length === 0) {
    return <p className="text-sm text-muted-foreground">This log has no raiders on this pull.</p>;
  }

  return (
    <AccordionList>
      {players.map((player) => {
        const expanded = expandedPlayer === player.sourceId;
        const items = player.gearSnapshot.filter((s) => s.itemId > 0);
        return (
          <PlayerAccordionRow
            key={player.sourceId}
            name={player.name}
            className={player.className}
            spec={player.spec}
            isExpanded={expanded}
            onToggle={() => setExpandedPlayer(expanded ? null : player.sourceId)}
            summary={
              <span className="text-muted-foreground">
                {items.length > 0 ? `${items.length} items` : "Gear not in the log"}
              </span>
            }
          >
            {items.length > 0 ? (
              <ul className="divide-y divide-border text-sm">
                {items.map((slot) => (
                  <li key={slot.slotIndex} className="grid grid-cols-[5.5rem_minmax(0,1fr)] gap-x-3 py-2">
                    <span className="text-muted-foreground">{slot.slotName}</span>
                    <div className="min-w-0">
                      <ItemLink
                        id={slot.itemId}
                        name={slot.itemName}
                        gameVersion={gameVersion}
                        className="font-medium"
                      />
                      <p className="flex flex-wrap gap-x-3 text-muted-foreground">
                        {slot.itemLevel > 0 && <span className="tabular-nums">Item level {slot.itemLevel}</span>}
                        {/* An enchantment id, not a spell id: a Wowhead link
                            would rename it after an unrelated spell. */}
                        {slot.enchantId > 0 && <span>{slot.enchantName || "Enchanted"}</span>}
                        <GemLinks gems={slot.gems} gameVersion={gameVersion} />
                      </p>
                    </div>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="py-3 text-sm text-muted-foreground">This log doesn&apos;t record what they wore.</p>
            )}
          </PlayerAccordionRow>
        );
      })}
    </AccordionList>
  );
}
