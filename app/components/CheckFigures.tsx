import { Check, CircleHelp, X } from "lucide-react";
import GameSlot from "./GameSlot";

// What each check looks for, drawn with the game's own icons. Examples, not
// data: the words in them are read out, the icons and marks are not.

const EMPTY = "inventoryslot_empty";

const MARKS = {
  good: { Icon: Check, color: "text-status-good" },
  bad: { Icon: X, color: "text-status-bad" },
  unknown: { Icon: CircleHelp, color: "text-muted-foreground" },
};

type Mark = keyof typeof MARKS;

function MarkIcon({ mark, className = "size-5" }: { mark: Mark; className?: string }) {
  const { Icon, color } = MARKS[mark];
  return <Icon aria-hidden strokeWidth={2.5} className={`shrink-0 ${className} ${color}`} />;
}

/** One way to do it per row: the icons, what they are, and whether that counts. */
export function WaysFigure({
  rows,
}: {
  rows: readonly { icons: readonly (string | null)[]; label: string; mark: "good" | "bad" }[];
}) {
  const hasPair = rows.some((row) => row.icons.length > 1);
  return (
    <ul className="divide-y divide-border">
      {rows.map(({ icons, label, mark }) => (
        <li key={label} className="flex items-center gap-4 py-3 first:pt-0 last:pb-0">
          <span className={`flex shrink-0 gap-1.5 ${hasPair ? "w-24" : ""}`}>
            {icons.map((icon, i) => (
              <GameSlot key={i} icon={icon ?? EMPTY} />
            ))}
          </span>
          <span className="min-w-0 flex-1 font-medium">
            {label}
            <span className="sr-only">{mark === "good" ? ": counts" : ": doesn't count"}</span>
          </span>
          <MarkIcon mark={mark} />
        </li>
      ))}
    </ul>
  );
}

/** Six pulls in a row, with the food eaten on the first and then forgotten. */
export function PullsFigure({ icon }: { icon: string }) {
  return (
    <ol className="grid grid-cols-6 gap-1.5 sm:gap-2.5">
      {Array.from({ length: 6 }, (_, i) => (
        <li key={i} className="flex flex-col items-center gap-2 text-sm text-muted-foreground">
          <GameSlot icon={i === 0 ? icon : EMPTY} size="bar" className="[--slot:4rem]" />
          <span className="tabular-nums">
            <span className="sr-only">Pull </span>
            {i + 1}
            <span className="sr-only">: {i === 0 ? "fed" : "no food"}</span>
          </span>
          <MarkIcon mark={i === 0 ? "good" : "bad"} className="size-4" />
        </li>
      ))}
    </ol>
  );
}

/** Buffs side by side, each with the audit's word for it. */
export function BuffsFigure({ buffs }: { buffs: readonly { icon: string; name: string; note: string; mark: Mark }[] }) {
  return (
    <ul className="divide-y divide-border">
      {buffs.map(({ icon, name, note, mark }) => (
        <li key={name} className="flex items-center gap-4 py-3 first:pt-0 last:pb-0">
          <GameSlot icon={icon} />
          <span className="min-w-0 flex-1 font-medium">{name}</span>
          <span className="flex items-center gap-2 text-sm text-muted-foreground">
            {note}
            <MarkIcon mark={mark} />
          </span>
        </li>
      ))}
    </ul>
  );
}

/** Points in talents, under their icons, for one or two builds. */
export function TalentsFigure({
  builds,
}: {
  builds: readonly {
    /** Who, when there are two to tell apart. */
    who?: { label: string; color: string };
    talents: readonly { icon: string; name: string; points: string; short?: boolean }[];
  }[];
}) {
  return (
    <div className="space-y-6">
      {builds.map(({ who, talents }, i) => (
        <div key={i} className="space-y-3">
          {who && (
            <p className="flex items-center gap-2 text-sm font-medium">
              <span aria-hidden className={`size-2.5 rounded-sm ${who.color}`} />
              {who.label}
            </p>
          )}
          <ul className="grid grid-cols-3 gap-3">
            {talents.map(({ icon, name, points, short }) => (
              <li key={name} className="flex flex-col gap-2 sm:flex-row sm:items-center sm:gap-3">
                <GameSlot icon={icon} size={builds.length === 1 ? "lg" : "md"} />
                <span className="min-w-0 text-sm leading-tight">
                  <span className={`block text-base font-semibold tabular-nums ${short ? "text-status-bad" : ""}`}>
                    {points}
                  </span>
                  <span className="text-muted-foreground">{name}</span>
                </span>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </div>
  );
}
