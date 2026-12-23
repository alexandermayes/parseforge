import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { pageMetadata } from "@/lib/page-metadata";
import { guildPath, isLogsSite, readGuildParams, realmLabel } from "@/lib/guild-links";
import GuildRaidNights from "./GuildRaidNights";

type Params = Promise<{ region: string; server: string; name: string }>;
type SearchParams = Promise<Record<string, string | string[] | undefined>>;

// Everything on a guild page is Warcraft Logs' own list of logs, so search gets
// nothing from it that the guild's page there doesn't already have: noindex,
// and out of app/sitemap.ts, until it carries something only ParseForge works
// out (PARSEFORGE-RANKINGS-SPEC.md, "index only pages with substance").
export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const ref = readGuildParams(await params);
  if (!ref) return { title: "Guild not found", robots: { index: false } };
  const realm = realmLabel(ref.server);
  return {
    ...pageMetadata({
      title: `${ref.name}, ${realm} raid nights`,
      description: `${ref.name}'s last public logs from ${realm} (${ref.region.toUpperCase()}), night by night. Open any raid in ParseForge.`,
      path: guildPath(ref),
    }),
    robots: { index: false, follow: true },
  };
}

export default async function GuildPage({ params, searchParams }: { params: Params; searchParams: SearchParams }) {
  const ref = readGuildParams(await params);
  if (!ref) notFound();
  const site = (await searchParams).site;
  return (
    <main className="pt-8 pb-16 sm:pt-12 lg:pt-16">
      <GuildRaidNights guildRef={ref} site={isLogsSite(site) ? site : null} />
    </main>
  );
}
