import Link from "next/link";
import { Check, X } from "lucide-react";
import { demoReportPath } from "@/lib/demo-report";
import RecentReports from "./RecentReports";
import ReportUrlForm from "./ReportUrlForm";

// Read from the example report. They come from the log itself, so unlike a
// percentile or a comparison they never change.
const EXAMPLE_FIXES = [
  { done: false, text: "Use a flask or both elixirs before the pull" },
  { done: false, text: "Enchant your boots, bracers and cloak" },
  { done: false, text: "Put a buff on your weapon before the pull" },
  { done: true, text: "Food buff was up" },
];

function ExampleResult() {
  return (
    <Link
      href={demoReportPath()}
      prefetch={false}
      className="surface-card block space-y-4 p-5 transition-interactive hover:border-muted-foreground/50"
    >
      <div className="space-y-0.5">
        <p className="text-sm text-muted-foreground">From the example report</p>
        <h2 className="text-heading">A hunter on The Lurker Below</h2>
      </div>
      <p className="text-3xl font-semibold tracking-tight tabular-nums">
        439 <span className="text-base font-medium tracking-normal text-muted-foreground">DPS</span>
      </p>
      <ul className="divide-y divide-border border-t border-border text-sm">
        {EXAMPLE_FIXES.map(({ done, text }) => {
          const Icon = done ? Check : X;
          return (
            <li key={text} className="flex items-start gap-2 py-2">
              <Icon
                aria-hidden
                className={`mt-0.5 size-4 shrink-0 ${done ? "text-status-good" : "text-status-bad"}`}
              />
              {text}
            </li>
          );
        })}
      </ul>
      <p className="link w-fit text-sm">Open this report</p>
    </Link>
  );
}

export function LandingHero() {
  return (
    <div className="space-y-12">
      <div className="grid items-center gap-x-14 gap-y-10 lg:grid-cols-[minmax(0,1fr)_22rem]">
        <div className="space-y-7">
          <div className="space-y-4">
            <h1 className="max-w-[16ch] text-4xl leading-[1.08] font-semibold tracking-tight text-balance sm:text-5xl">
              See what to fix before your next pull
            </h1>
            <p className="max-w-[58ch] text-lg leading-relaxed text-muted-foreground">
              ParseForge reads your Warcraft Logs report and compares your WoW Forever or WoW Classic raid with
              top-ranked players: DPS and HPS, gear, talents, buffs and casts.
            </p>
          </div>
          <div className="max-w-2xl">
            <ReportUrlForm />
          </div>
        </div>
        <ExampleResult />
      </div>
      <RecentReports />
    </div>
  );
}
