"use client";

import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { ClipboardCheck, User, Users } from "lucide-react";
import HowItWorks from "./HowItWorks";

const PARTS = [
  { icon: Users, title: "Raid", description: "Who did what, who died, and who came unprepared." },
  { icon: User, title: "Player", description: "One raider next to the top players of their spec." },
  { icon: ClipboardCheck, title: "Buff & gear audit", description: "Every missing flask, food, enchant and gem." },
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
        className="max-h-[85vh] overflow-y-auto !z-[200] sm:max-w-2xl"
        aria-describedby={undefined}
        onCloseAutoFocus={onCloseAutoFocus}
      >
        <DialogHeader className="pr-10 text-left">
          <DialogTitle className="text-heading">How ParseForge works</DialogTitle>
        </DialogHeader>

        <HowItWorks />

        <div className="space-y-3 border-t border-border pt-4">
          <h3 className="text-heading-sm">What&apos;s in a report</h3>
          <ul className="space-y-3 text-sm">
            {PARTS.map(({ icon: Icon, title, description }) => (
              <li key={title} className="flex gap-3">
                <Icon aria-hidden className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
                <p>
                  <span className="font-medium">{title}</span>{" "}
                  <span className="text-muted-foreground">{description}</span>
                </p>
              </li>
            ))}
          </ul>
        </div>
      </DialogContent>
    </Dialog>
  );
}
