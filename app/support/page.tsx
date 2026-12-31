import { notFound } from "next/navigation";
import { ExternalLink } from "lucide-react";
import { ActionSteps, LandingPage, LandingSection } from "@/app/components/AuditSections";
import GameSlot from "@/app/components/GameSlot";
import PosterHeading from "@/app/components/PosterHeading";
import SupporterStage from "@/app/components/SupporterStage";
import { Button } from "@/components/ui/button";
import { pageMetadata } from "@/lib/page-metadata";
import { patreonUrl, supporterTierOn } from "@/lib/supporter-config";

export const metadata = pageMetadata({
  title: "Support ParseForge",
  description:
    "ParseForge is free for every raider. Support it on Patreon to help pay for the servers behind it.",
  path: "/support",
});

/** Not there until there is a Patreon page to send people to. The perks wait until sign-in is set up as well. */
export default function SupportPage() {
  const href = patreonUrl();
  if (!href) notFound();

  return (
    <LandingPage>
      <header className="flex flex-col items-center gap-7 text-center sm:gap-9">
        <GameSlot icon="inv_misc_coin_02" size="lg" />
        <PosterHeading as="h1" size="poster">
          Keep the forge lit.
        </PosterHeading>
        <p className="max-w-measure text-lg text-balance text-muted-foreground">
          ParseForge is free for every raider, and supporters help pay for the servers.
        </p>
        <Button asChild size="lg" className="press">
          <a href={href} target="_blank" rel="noopener noreferrer">
            Support on Patreon
            <ExternalLink aria-hidden />
          </a>
        </Button>
      </header>

      {supporterTierOn() && (
        <>
          <SupporterStage />
          <LandingSection title="Turn them on">
            <ActionSteps
              steps={[
                { icon: "inv_misc_coin_17", text: "Join on Patreon" },
                { icon: "achievement_guildperk_everybodysfriend", text: "Connect Discord in your Patreon settings" },
                { icon: "inv_misc_key_14", text: "Sign in on this page with Discord" },
              ]}
            />
          </LandingSection>
        </>
      )}
    </LandingPage>
  );
}
