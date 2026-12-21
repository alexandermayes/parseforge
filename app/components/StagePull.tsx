import { outcomeText, type Pull } from "@/lib/pull-label";
import { formatFightTime } from "@/lib/utils";
import BossPortrait from "./BossPortrait";

/** Which pull a stage is about, in its corner: the boss, and how it went. */
export default function StagePull({ fight }: { fight: Pull }) {
  return (
    <div className="flex items-center gap-3 sm:flex-row-reverse sm:text-right">
      <BossPortrait boss={fight.name} className="w-24 sm:w-36" />
      <div>
        <p className="font-medium">{fight.name}</p>
        <p className="text-sm text-stage-muted tabular-nums">
          {outcomeText(fight)} &middot; {formatFightTime(fight.duration)}
        </p>
      </div>
    </div>
  );
}
