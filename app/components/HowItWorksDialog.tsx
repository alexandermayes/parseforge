"use client";

import { Hammer, Shield, TrendingUp, Sparkles, BarChart3, History } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { SUPPORTED_GAMES_TEXT } from "@/lib/game-versions";

const STEPS = [
  "Paste a Warcraft Logs report URL. ParseForge reads the game from the log.",
  "Pick a boss fight and your character",
  "See how you compare with the top-ranked players of your spec",
  "Work through the suggestions, ranked by impact",
];

const FEATURES = [
  {
    icon: BarChart3,
    title: "DPS & HPS Analysis",
    description:
      "Your Warcraft Logs percentile, and how far you are from the top-ranked players of your spec on that boss.",
  },
  {
    icon: Shield,
    title: "Gear & Enchant Audit",
    description:
      "Missing enchants, empty gem sockets where the game has them, and the gear top performers use in each slot.",
  },
  {
    icon: TrendingUp,
    title: "Raid Overview",
    description:
      "Every player in the raid at a glance: throughput, deaths, consumables, activity, and avoidable damage taken.",
  },
  {
    icon: Sparkles,
    title: "Buff & Consumable Tracking",
    description:
      "Flask, elixir, food, and weapon buff uptime for every player, on one pull or across every kill.",
  },
  {
    icon: Hammer,
    title: "Talent Comparison",
    description: "Your talent build next to the closest build among the top-ranked players of your spec.",
  },
  {
    icon: History,
    title: "Personal History",
    description:
      "DPS trends, percentile changes, and score deltas between your raids on the same boss.",
  },
];

export default function HowItWorksDialog({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        className="sm:max-w-2xl max-h-[85vh] overflow-y-auto !z-[200]"
        aria-describedby={undefined}
      >
        <DialogHeader>
          <DialogTitle className="text-xl text-gradient-gold">How ParseForge Works</DialogTitle>
        </DialogHeader>

        <div className="space-y-6 mt-2">
          <div className="space-y-3">
            <h3 className="text-sm font-semibold text-foreground">Get Started in Seconds</h3>
            <ol className="space-y-2">
              {STEPS.map((step, i) => (
                <li key={step} className="flex gap-3 text-sm text-muted-foreground">
                  <span className="flex-shrink-0 w-6 h-6 rounded-full bg-gold-from/10 text-gold-from text-xs font-bold flex items-center justify-center">
                    {i + 1}
                  </span>
                  {step}
                </li>
              ))}
            </ol>
          </div>

          <div className="h-px bg-border" />

          <div className="space-y-3">
            <h3 className="text-sm font-semibold text-foreground">Features</h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {FEATURES.map((f) => (
                <div key={f.title} className="space-y-1">
                  <div className="flex items-center gap-2">
                    <f.icon className="w-4 h-4 text-gold-from" aria-hidden />
                    <h4 className="text-sm font-medium text-foreground">{f.title}</h4>
                  </div>
                  <p className="text-xs text-muted-foreground leading-relaxed">{f.description}</p>
                </div>
              ))}
            </div>
          </div>

          <div className="h-px bg-border" />

          <div className="space-y-1">
            <h3 className="text-sm font-semibold text-foreground">Supported Games</h3>
            <p className="text-xs text-muted-foreground">{SUPPORTED_GAMES_TEXT}.</p>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
