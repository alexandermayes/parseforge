"use client";

import { CircleHelp } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { cn } from "@/lib/utils";
import GameSlot from "./GameSlot";

const STEPS = [
  { icon: "inv_letter_15", text: "Paste your Warcraft Logs link" },
  { icon: "ability_hunter_snipershot", text: "Pick a boss and a raider" },
  { icon: "inv_hammer_05", text: "Fix what's at the top" },
];

const PARTS = [
  { title: "Raid", description: "Who did what, who died, and who came unprepared." },
  { title: "Player", description: "One raider next to the top players of their spec." },
  { title: "Buff & gear audit", description: "Every missing flask, food, enchant and gem." },
];

/** The button beside the report link field, and what it opens. */
export default function HowItWorksDialog({ className }: { className?: string }) {
  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button variant="ghost" className={cn("press h-11 sm:h-10", className)}>
          <CircleHelp aria-hidden />
          How it works
        </Button>
      </DialogTrigger>
      <DialogContent className="max-h-[85vh] gap-8 overflow-y-auto sm:max-w-xl" aria-describedby={undefined}>
        <DialogHeader className="pr-10 text-left">
          <DialogTitle className="text-heading-lg">How it works</DialogTitle>
        </DialogHeader>

        <ol className="space-y-4">
          {STEPS.map(({ icon, text }, i) => (
            <li key={text} className="flex items-center gap-4 text-lg leading-snug font-medium">
              <GameSlot icon={icon} size="lg" hotkey={i + 1} />
              {text}
            </li>
          ))}
        </ol>

        <div className="space-y-3 border-t border-border pt-6">
          <h3 className="text-heading-sm">What&apos;s in a report</h3>
          <dl className="space-y-3 text-sm">
            {PARTS.map(({ title, description }) => (
              <div key={title}>
                <dt className="font-medium">{title}</dt>
                <dd className="text-muted-foreground">{description}</dd>
              </div>
            ))}
          </dl>
        </div>
      </DialogContent>
    </Dialog>
  );
}
