"use client";

import { useEffect } from "react";
import Link from "next/link";
import useSWR from "swr";
import posthog from "@/lib/analytics";
import { ExternalLink } from "lucide-react";
import GameSlot from "@/app/components/GameSlot";
import GuildSearchForm from "@/app/components/GuildSearchForm";
import LoadError from "@/app/components/LoadError";
import ForgeLoading from "@/app/components/ForgeLoading";
import { PanelSkeleton, StageSkeleton } from "@/app/components/Skeletons";
import { RaidNightList, RaidNightStage } from "@/app/components/RaidNights";
import { ApiError, describeGuildError, fetchJson } from "@/lib/api-error";
import { realmLabel, type GuildRef, type LogsSite } from "@/lib/guild-links";
import type { GuildPage } from "@/lib/guild";
import { useEarlyRequest } from "@/lib/use-early-request";
import { ART } from "@/lib/game-art";
import { LOADING_NOTES } from "@/lib/loading-notes";

// A failed load waits for the visitor to try again, as a report does.
const OPTIONS = { shouldRetryOnError: false, revalidateOnFocus: false };

const fetcher = (url: string) => fetchJson<GuildPage>(url);

export default function GuildRaidNights({ guildRef, site }: { guildRef: GuildRef; site: LogsSite | null }) {
  const query = new URLSearchParams({
    region: guildRef.region,
    server: guildRef.server,
    name: guildRef.name,
    ...(site && { site }),
  });
  const url = `/api/guild?${query}`;
  useEarlyRequest({ url });
  const { data, error, isLoading, isValidating, mutate } = useSWR<GuildPage>(url, fetcher, OPTIONS);
  const guild = data?.guild;
  const failed = !data && error;

  useEffect(() => {
    if (!data) return;
    posthog.capture("guild_viewed", {
      site: data.guild.site,
      nights: data.nights.length,
      logs: data.nights.reduce((sum, n) => sum + 1 + n.others.length, 0),
    });
  }, [data]);

  useEffect(() => {
    if (failed) posthog.capture("guild_load_failed", { kind: error instanceof ApiError ? error.kind : "unknown" });
  }, [failed, error]);

  // The name and realm are in the link, so they are on screen before Warcraft Logs answers.
  const name = guild?.name ?? guildRef.name;
  const realm = guild?.serverName ?? realmLabel(guildRef.server);
  const [latest, ...earlier] = data?.nights ?? [];
  const notFound = failed && error instanceof ApiError && error.kind === "not_found";

  return (
    <div className="space-y-10">
      <header className="flex flex-wrap items-center gap-x-5 gap-y-3">
        <GameSlot icon={ART.guild} size="lg" />
        <div className="min-w-0 flex-1 space-y-1">
          <h1 className="text-3xl leading-tight font-semibold tracking-tight break-words sm:text-4xl">{name}</h1>
          <p className="text-muted-foreground">
            {realm} &middot; {guildRef.region.toUpperCase()}
          </p>
        </div>
        {data && (
          <a
            href={data.logsUrl}
            target="_blank"
            rel="noopener noreferrer"
            // Its own row on a phone, so the realm line keeps its width.
            className="link inline-flex items-center gap-1.5 text-sm max-sm:basis-full"
          >
            On Warcraft Logs
            <ExternalLink aria-hidden className="size-3.5" />
          </a>
        )}
      </header>

      {isLoading && (
        <>
          <StageSkeleton>
            <ForgeLoading notes={LOADING_NOTES.guild} slow="Still working. This one is taking a while.">
              {`Finding ${name}'s logs on Warcraft Logs.`}
            </ForgeLoading>
          </StageSkeleton>
          <PanelSkeleton rows={5} />
        </>
      )}

      {failed && (
        <LoadError
          error={error}
          copy={describeGuildError(error)}
          onRetry={() => void mutate()}
          retrying={isValidating}
        >
          {notFound && (
            <GuildSearchForm initial={{ name: guildRef.name, realm, region: guildRef.region }} />
          )}
        </LoadError>
      )}

      {data && latest && (
        <>
          <RaidNightStage night={latest} />
          <RaidNightList nights={earlier} />
          <p className="text-sm text-muted-foreground">
            {name}&rsquo;s last public logs on Warcraft Logs, newest first.
          </p>
        </>
      )}

      {data && !latest && (
        <div className="panel max-w-2xl space-y-3">
          <h2 className="text-heading-lg">No public logs from {name} yet</h2>
          <p className="max-w-measure text-muted-foreground">
            Unlisted and private logs don&rsquo;t show up here. Paste one on the home page and it opens as usual.
          </p>
          <Link href="/" className="link">
            Paste a log
          </Link>
        </div>
      )}
    </div>
  );
}
