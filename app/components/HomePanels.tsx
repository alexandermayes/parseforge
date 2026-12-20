import { classColor } from "@/lib/constants";
import { DEMO_AUDIT } from "@/lib/demo-audit";
import { DEMO_AWARDS, DEMO_GRADES } from "@/lib/demo-pull";
import { cn } from "@/lib/utils";
import BentoPanel from "./BentoPanel";
import DemoReportLink from "./DemoReportLink";
import GameSlot from "./GameSlot";
import GradeStamp from "./GradeStamp";

// Five rows each, spread to the height of the raid frames beside them.
const ROWS = "grid h-full auto-rows-fr divide-y divide-border";
const ROW = "flex min-h-16 items-center gap-4";

/** The three questions a report answers, each with the example pull's real answer. */
export default function HomePanels({ as }: { as?: "h2" | "h3" }) {
  return (
    <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
      <BentoPanel
        as={as}
        title="How did I do?"
        action={
          <DemoReportLink tab="player" placement="panel">
            Open the player view
          </DemoReportLink>
        }
      >
        <ul className={ROWS}>
          {DEMO_GRADES.map(({ icon, label, grade }) => (
            <li key={label} className={cn(ROW, "font-medium")}>
              <GameSlot icon={icon} />
              <span className="flex-1">{label}</span>
              <GradeStamp grade={grade} />
            </li>
          ))}
        </ul>
      </BentoPanel>

      <BentoPanel
        as={as}
        title="Who do I talk to?"
        action={
          <DemoReportLink tab="raid" placement="panel">
            Open the raid view
          </DemoReportLink>
        }
      >
        <ul className={ROWS}>
          {DEMO_AWARDS.map(({ icon, title, winners, className, stat }) => (
            <li key={title} className={ROW}>
              <GameSlot icon={icon} />
              <div className="min-w-0">
                <p className="font-medium">{title}</p>
                <p className="text-sm text-muted-foreground">
                  {className ? (
                    <span className="font-medium" style={{ color: classColor(className) }}>
                      {className}
                    </span>
                  ) : (
                    `${winners} raiders`
                  )}
                  , {stat}
                </p>
              </div>
            </li>
          ))}
        </ul>
      </BentoPanel>

      <BentoPanel
        as={as}
        title="Who was missing what?"
        className="md:max-lg:col-span-2"
        action={
          <DemoReportLink tab="cla" placement="panel">
            Open the audit
          </DemoReportLink>
        }
      >
        <div className="space-y-4">
          <ul className="grid grid-cols-5 gap-2 md:max-lg:grid-cols-13">
            {DEMO_AUDIT.raid.map(({ className, missing }, i) => (
              <li key={i}>
                <GameSlot
                  icon={`classicon_${className.toLowerCase()}`}
                  size="bar"
                  count={missing || undefined}
                  lit={missing === 0}
                  className="[--slot:4rem]"
                />
                <span className="sr-only">
                  {className}: {missing === 0 ? "nothing missing" : `${missing} missing`}
                </span>
              </li>
            ))}
          </ul>
          <p className="text-sm text-muted-foreground">Enchants missing. Gold has them all.</p>
        </div>
      </BentoPanel>
    </div>
  );
}
