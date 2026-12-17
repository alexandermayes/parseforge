"use client";

import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { SUPPORTED_GAMES_TEXT } from "@/lib/game-versions";

const STEPS = [
  "Paste a Warcraft Logs report link. ParseForge reads the game from the log.",
  "Pick a pull, then a raider.",
  "Fix the first thing it tells you to, then work down the list.",
];

const PARTS = [
  {
    title: "Raid",
    description:
      "Everyone on one pull: damage and healing, deaths, flasks, food, enchants and damage taken.",
  },
  {
    title: "Player",
    description:
      "One raider next to the top-ranked players of their spec on that boss: gear, talents, buffs and casts.",
  },
  {
    title: "Buff & gear audit",
    description:
      "Flask, elixir, food and weapon buff uptime plus gear problems for the whole raid, on one pull or across the boss kills.",
  },
];

export default function HowItWorksDialog({
  open,
  onOpenChange,
  onCloseAutoFocus,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onCloseAutoFocus?: (event: Event) => void;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        className="max-h-[85vh] overflow-y-auto !z-[200]"
        aria-describedby={undefined}
        onCloseAutoFocus={onCloseAutoFocus}
      >
        <DialogHeader className="pr-10 text-left">
          <DialogTitle className="text-heading">How ParseForge works</DialogTitle>
        </DialogHeader>

        <ol className="list-decimal space-y-2 pl-5 text-sm leading-relaxed marker:text-muted-foreground">
          {STEPS.map((step) => (
            <li key={step} className="pl-1">
              {step}
            </li>
          ))}
        </ol>

        <div className="space-y-3 border-t border-border pt-4">
          <h3 className="text-heading-sm">What&apos;s in a report</h3>
          <dl className="space-y-3 text-sm leading-relaxed">
            {PARTS.map(({ title, description }) => (
              <div key={title}>
                <dt className="font-medium">{title}</dt>
                <dd className="text-muted-foreground">{description}</dd>
              </div>
            ))}
          </dl>
        </div>

        <p className="border-t border-border pt-4 text-sm leading-relaxed text-muted-foreground">
          Works with {SUPPORTED_GAMES_TEXT}. Your last raids on each boss are kept in this browser, so
          you can see whether you improved.
        </p>
      </DialogContent>
    </Dialog>
  );
}
