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
import { RaidNightListSkeleton, RaidNightStageSkeleton } from "@/app/components/Skeletons";
import { RaidNightList, RaidNightStage } from "@/app/components/RaidNights";
import { Skeleton } from "@/components/ui/skeleton";
import { ApiError, describeGuildError, fetchJson } from "@/lib/api-error";
import { realmLabel, type GuildRef, type LogsSite } from "@/lib/guild-links";
import type { GuildPage } from "@/lib/guild";
import { useEarlyRequest } from "@/lib/use-early-request";
import { ART } from "@/lib/game-art";
import { LOADING_NOTES } from "@/lib/loading-notes";
import { cn } from "@/lib/utils";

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
    // As tall as the window while it loads and once the nights are in, so the
    // foot of the page isn't in view and then pushed out of it.
    <div className={cn("space-y-10", (isLoading || latest) && "min-h-svh")}>
      <header className="flex flex-wrap items-center gap-x-5 gap-y-3">
        <GameSlot icon={ART.guild} size="lg" />
        <div className="min-w-0 flex-1 space-y-1">
          <h1 className="text-3xl leading-tight font-semibold tracking-tight break-words sm:text-4xl">{name}</h1>
          <p className="text-muted-foreground">
            {realm} &middot; {guildRef.region.toUpperCase()}
          </p>
        </div>
        {/* The link's room, so its row on a phone is there before it is. */}
        {isLoading && (
          <span aria-hidden className="max-sm:basis-full">
            <Skeleton className="h-5 w-36" />
          </span>
        )}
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
          <RaidNightStageSkeleton>
            <ForgeLoading
              notes={LOADING_NOTES.guild}
              slow="Still working. This one is taking a while."
              // A smaller hammer on a wide screen, where a night's bosses take two short rows.
              className="lg:[&_.forge-loader]:[--forge:6.5rem]"
            >
              {`Finding ${name}'s logs on Warcraft Logs.`}
            </ForgeLoading>
          </RaidNightStageSkeleton>
          <RaidNightListSkeleton />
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
        <div className="arrive space-y-10">
          <RaidNightStage night={latest} />
          <RaidNightList nights={earlier} />
          <p className="text-sm text-muted-foreground">
            {name}&rsquo;s last public logs on Warcraft Logs, newest first.
          </p>
        </div>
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
