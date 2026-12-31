"use client";

import { Suspense, useState } from "react";
import { useSearchParams } from "next/navigation";
import { Button } from "@/components/ui/button";
import { ART } from "@/lib/game-art";
import { useMe, useMemberState } from "@/lib/use-member";
import GameSlot from "./GameSlot";
import PosterHeading from "./PosterHeading";
import Stage from "./Stage";

const PERKS = [
  {
    icon: "spell_holy_borrowedtime",
    title: "Lookups kept for you",
    text: "Everyone on ParseForge shares one hourly quota from Warcraft Logs. Supporters have the last tenth to themselves.",
  },
  {
    icon: "ability_vanish",
    title: "No ads",
    text: "None on your reports and none on the raid audit.",
  },
  {
    icon: ART.kills,
    title: "Room for raid night",
    text: "Open three times as many logs a minute. The Discord bot's daily cap doesn't count you.",
  },
];

function SignInFailed() {
  if (useSearchParams().get("signin") !== "failed") return null;
  return (
    <p role="alert" className="text-status-bad">
      Discord didn&apos;t sign you in. Try again.
    </p>
  );
}

/** The perks as buffs: greyed out until they are on for the person looking. */
export default function SupporterStage() {
  const state = useMemberState();
  const { me, checkAgain, signOut } = useMe();
  const [checking, setChecking] = useState(false);
  const [note, setNote] = useState("");
  const supporter = state === "supporter";
  const name = me?.signedIn ? me.name : null;

  const check = async () => {
    if (checking) return;
    setChecking(true);
    setNote("");
    try {
      const now = await checkAgain();
      setNote(now?.signedIn && now.supporter ? "" : "Still no Supporter role. Patreon can take a few minutes.");
    } catch {
      setNote("Couldn't ask Discord. Try again in a minute.");
    }
    setChecking(false);
  };

  const leave = async () => {
    setNote("");
    try {
      await signOut();
    } catch {
      setNote("Couldn't sign you out. Try again.");
    }
  };

  return (
    <Stage aria-labelledby="perks">
      <div className="space-y-10 lg:space-y-14">
        <PosterHeading id="perks">What supporters get</PosterHeading>
        <ul className="grid gap-x-10 gap-y-8 lg:grid-cols-3">
          {PERKS.map(({ icon, title, text }) => (
            <li key={title} className="flex items-start gap-4">
              <GameSlot icon={icon} size="lg" lit={supporter} dim={!supporter} />
              <div className="space-y-1">
                <h3 className="text-lg leading-snug font-medium">{title}</h3>
                <p className="leading-relaxed text-stage-muted">{text}</p>
              </div>
            </li>
          ))}
        </ul>
        <div className="flex flex-wrap items-center justify-between gap-x-10 gap-y-5 border-t border-border pt-8">
          <div role="status" className="max-w-measure space-y-1">
            <p className="text-lg text-balance">
              {supporter
                ? `All three are on${name ? `, ${name}` : ""}. Thanks for keeping the forge lit.`
                : state === "member"
                  ? `${name ? `${name}, you're` : "You're"} signed in, but you don't have the Supporter role yet. Connect Discord on Patreon, then check again.`
                  : "Already a supporter? Sign in to turn them on."}
            </p>
            {note && <p className="text-stage-muted">{note}</p>}
            {state === null && (
              <Suspense>
                <SignInFailed />
              </Suspense>
            )}
          </div>
          <div className="flex flex-wrap gap-2">
            {state === null && (
              <Button asChild variant="outline" size="lg" className="press">
                {/* A plain link: the router would fetch it early, and it starts the sign-in. */}
                <a href="/api/auth/discord?next=/support">Sign in with Discord</a>
              </Button>
            )}
            {state === "member" && (
              <Button variant="outline" size="lg" className="press" onClick={check} aria-disabled={checking || undefined}>
                {checking ? "Checking…" : "Check again"}
              </Button>
            )}
            {state !== null && (
              <Button variant="ghost" size="lg" className="press" onClick={leave}>
                Sign out
              </Button>
            )}
          </div>
        </div>
      </div>
    </Stage>
  );
}
