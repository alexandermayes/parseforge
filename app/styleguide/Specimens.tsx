"use client";

import { useState, type ReactNode } from "react";
import { Link2, RotateCcw } from "lucide-react";
import ComparisonBar from "@/app/components/ComparisonBar";
import CopyButton from "@/app/components/CopyButton";
import GradeStamp from "@/app/components/GradeStamp";
import Hint from "@/app/components/Hint";
import LoadError from "@/app/components/LoadError";
import LoadingStatus from "@/app/components/LoadingStatus";
import Stage from "@/app/components/Stage";
import StatHero from "@/app/components/StatHero";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ApiError } from "@/lib/api-error";

const STRIKES = [43, 57, 84, 33, 6];

function Moment({ name, rule, children }: { name: string; rule: string; children: ReactNode }) {
  return (
    <div className="space-y-5">
      <div className="space-y-1">
        <h3 className="text-heading">{name}</h3>
        <p className="text-sm text-muted-foreground">{rule}</p>
      </div>
      {children}
    </div>
  );
}

export function MotionSpecimens() {
  const [run, setRun] = useState(0);
  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <Button variant="outline" onClick={() => setRun(run + 1)}>
          <RotateCcw aria-hidden />
          Play again
        </Button>
        <p className="text-sm text-muted-foreground motion-safe:hidden">
          Your device asks for less motion, so nothing here will move.
        </p>
      </div>
      <div className="grid gap-x-10 gap-y-12 lg:grid-cols-2">
        <Moment name="Stamp" rule="A grade and its number land. Once per result.">
          <Stage key={run} aria-label="Stamp">
            <div className="flex flex-wrap items-center gap-x-4 gap-y-6 sm:gap-x-10">
              <StatHero value="439" unit="DPS" />
              <GradeStamp grade="C" size="lg" />
            </div>
          </Stage>
        </Moment>
        <div className="space-y-12">
          <Moment name="Strike" rule="Bars grow to their value. The figures beside them don't move.">
            <ul key={run} className="space-y-3">
              {STRIKES.map((percent, i) => (
                <li key={percent} className="flex items-center gap-3 text-sm tabular-nums">
                  <ComparisonBar percent={percent} kind="you" strike={i} />
                  <span className="w-10 text-right">{percent}%</span>
                </li>
              ))}
            </ul>
          </Moment>
          <Moment name="Press" rule="Color on hover, and a little give when pressed.">
            <Button className="press">Press and hold</Button>
          </Moment>
        </div>
      </div>
    </div>
  );
}

export function ControlSpecimens() {
  return (
    <div className="space-y-10">
      <div className="flex flex-wrap items-center gap-3">
        <Button>Analyze</Button>
        <Button variant="outline">View casts</Button>
        <Button variant="ghost">Cancel</Button>
        <CopyButton size="default" variant="outline" icon={<Link2 aria-hidden />} getText={() => window.location.href}>
          Copy link
        </CopyButton>
        <span className="inline-flex items-center gap-1 text-sm">
          Prep and play
          <Hint label="About this score">How closely prep and casts match the top players&apos;.</Hint>
        </span>
      </div>
      <p className="flex flex-wrap gap-2">
        <Badge variant="status_bad">High</Badge>
        <Badge variant="status_warn">Medium</Badge>
        <Badge variant="status_good">Kill</Badge>
        <Badge variant="status_info">New</Badge>
      </p>
      <LoadingStatus>Reading the pull.</LoadingStatus>
      <LoadError
        error={new ApiError("private", { status: 403, kind: "private" })}
        onRetry={() => {}}
        logUrl="https://www.warcraftlogs.com"
      />
    </div>
  );
}
