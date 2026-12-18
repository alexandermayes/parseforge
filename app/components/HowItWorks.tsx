import type { ReactNode } from "react";
import { Check, ChevronDown, X } from "lucide-react";
import { classColor } from "@/lib/constants";

// Small drawings of the three steps. The words are in the captions, so the
// drawings themselves are hidden from screen readers.

function Frame({ children }: { children: ReactNode }) {
  return (
    <div
      aria-hidden
      className="flex h-32 flex-col justify-center gap-2 overflow-hidden rounded-lg border border-border bg-surface-1 p-4 text-xs"
    >
      {children}
    </div>
  );
}

function PasteFigure() {
  return (
    <Frame>
      <span className="truncate rounded-md border border-field bg-surface-0 px-2.5 py-2 font-mono text-muted-foreground">
        warcraftlogs.com/reports/…
      </span>
      <span className="flex items-center gap-1 text-muted-foreground max-sm:hidden">
        {["Ctrl", "V"].map((key) => (
          <span key={key} className="rounded-sm border border-field bg-surface-2 px-1.5 py-0.5 font-medium">
            {key}
          </span>
        ))}
      </span>
    </Frame>
  );
}

const RAIDERS = [
  { name: "Warrior", dps: 899 },
  { name: "Hunter", dps: 439 },
  { name: "Mage", dps: 634 },
];

function PickFigure() {
  return (
    <Frame>
      <span className="flex items-center justify-between rounded-md border border-field bg-surface-0 px-2.5 py-1.5">
        <span className="truncate">
          The Lurker Below <span className="text-status-good">Kill</span>
        </span>
        <ChevronDown className="size-3 shrink-0 text-muted-foreground" />
      </span>
      <span className="grid">
        {RAIDERS.map(({ name, dps }) => (
          <span
            key={name}
            // Outlined, not filled: on a grey fill some light-theme class colours drop below 4.5:1.
            className={`flex justify-between rounded-sm px-2.5 py-0.5 tabular-nums ${name === "Hunter" ? "ring-1 ring-field ring-inset" : ""}`}
          >
            <span className="font-medium" style={{ color: classColor(name) }}>
              {name}
            </span>
            {dps}
          </span>
        ))}
      </span>
    </Frame>
  );
}

function MarkRow({ ok, children }: { ok: boolean; children: ReactNode }) {
  const Icon = ok ? Check : X;
  return (
    <span className="flex items-center gap-2">
      <Icon className={`size-3.5 shrink-0 ${ok ? "text-status-good" : "text-status-bad"}`} />
      <span className="truncate">{children}</span>
    </span>
  );
}

function FixFigure() {
  return (
    <Frame>
      <span className="text-muted-foreground">Fix this first</span>
      <MarkRow ok={false}>Use a flask</MarkRow>
      <MarkRow ok={false}>Enchant your boots</MarkRow>
      <MarkRow ok>Food buff was up</MarkRow>
    </Frame>
  );
}

const AUDIT_ROWS = [
  { name: "Warrior", marks: [false, false, false] },
  { name: "Warlock", marks: [true, false, true] },
  { name: "Mage", marks: [true, true, true] },
];

function AuditFigure() {
  return (
    <Frame>
      <span className="grid grid-cols-[1fr_repeat(3,3rem)] gap-y-1.5">
        <span />
        {["Flask", "Food", "Weapon"].map((h) => (
          <span key={h} className="text-center text-muted-foreground">
            {h}
          </span>
        ))}
        {AUDIT_ROWS.map(({ name, marks }) => (
          <span key={name} className="contents">
            <span className="font-medium" style={{ color: classColor(name) }}>
              {name}
            </span>
            {marks.map((ok, i) => {
              const Icon = ok ? Check : X;
              return (
                <Icon key={i} className={`mx-auto size-3.5 ${ok ? "text-muted-foreground" : "text-status-bad"}`} />
              );
            })}
          </span>
        ))}
      </span>
    </Frame>
  );
}

const STEPS = {
  report: [
    { figure: <PasteFigure />, text: "Paste your Warcraft Logs link" },
    { figure: <PickFigure />, text: "Pick a boss and a raider" },
    { figure: <FixFigure />, text: "Fix what's at the top" },
  ],
  audit: [
    { figure: <PasteFigure />, text: "Paste your Warcraft Logs link" },
    { figure: <AuditFigure />, text: "See who is missing what" },
    { figure: <FixFigure />, text: "Tell them before the next pull" },
  ],
};

/** The whole site in three pictures. */
export default function HowItWorks({ kind = "report" }: { kind?: keyof typeof STEPS }) {
  return (
    <ol className="grid gap-5 sm:grid-cols-3">
      {STEPS[kind].map(({ figure, text }, i) => (
        <li key={text} className="space-y-2.5">
          {figure}
          <p className="flex gap-2 text-sm font-medium">
            <span className="text-muted-foreground tabular-nums">{i + 1}</span>
            {text}
          </p>
        </li>
      ))}
    </ol>
  );
}
