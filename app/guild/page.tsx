import GameSlot from "@/app/components/GameSlot";
import GuildSearchForm from "@/app/components/GuildSearchForm";
import PosterHeading from "@/app/components/PosterHeading";
import { ART } from "@/lib/game-art";
import { pageMetadata } from "@/lib/page-metadata";

export const metadata = pageMetadata({
  title: "Find your guild's raid logs",
  description:
    "Type your guild and realm to see its last public Warcraft Logs, night by night, and open any raid in ParseForge.",
  path: "/guild",
});

export default function FindGuild() {
  return (
    <main className="pt-8 pb-16 sm:pt-12 lg:pt-16">
      <header className="flex flex-col items-center gap-7 sm:gap-9 lg:gap-11">
        <GameSlot icon={ART.guild} size="lg" />
        <PosterHeading as="h1" size="poster" className="text-center">
          <span className="block">Find your guild.</span>
          <span className="block">Pick a night.</span>
        </PosterHeading>
        <div className="w-full max-w-4xl space-y-4">
          <GuildSearchForm poster />
          <p className="text-lg text-balance text-muted-foreground">
            Every public log your guild puts on Warcraft Logs, sorted into raid nights.
          </p>
        </div>
      </header>
    </main>
  );
}
