"use client";

import { useId, useRef, useState, useTransition, type FormEvent, type RefObject } from "react";
import { useRouter } from "next/navigation";
import { CircleAlert } from "lucide-react";
import posthog from "@/lib/analytics";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ApiError, describeGuildError, fetchJson } from "@/lib/api-error";
import { GUILD_REGIONS, guildPath, makeGuildRef, parseGuildInput, type GuildRegion } from "@/lib/guild-links";
import { cn } from "@/lib/utils";

type Field = "guild" | "realm";

/**
 * Finds a guild by name and realm, or by a link to its Warcraft Logs page or to
 * any of its logs, which saves remembering how the realm is spelled.
 */
export default function GuildSearchForm({
  initial,
  poster = false,
}: {
  /** What was looked for, when it wasn't found. */
  initial?: { name?: string; realm?: string; region?: GuildRegion };
  /** Under a poster line, where finding the guild is the only thing to do. */
  poster?: boolean;
}) {
  const guildId = useId();
  const realmId = useId();
  const regionId = useId();
  const errorId = useId();
  const guildRef = useRef<HTMLInputElement>(null);
  const realmRef = useRef<HTMLInputElement>(null);
  const [guild, setGuild] = useState(initial?.name ?? "");
  const [realm, setRealm] = useState(initial?.realm ?? "");
  const [region, setRegion] = useState<GuildRegion>(initial?.region ?? "us");
  const [error, setError] = useState<{ field: Field; message: string } | null>(null);
  const [asking, setAsking] = useState(false);
  const [opening, startOpening] = useTransition();
  const router = useRouter();
  const busy = asking || opening;

  const refs: Record<Field, RefObject<HTMLInputElement | null>> = { guild: guildRef, realm: realmRef };
  const fail = (field: Field, message: string) => {
    setError({ field, message });
    refs[field].current?.focus();
  };
  const open = (path: string) => startOpening(() => router.push(path));

  /** A link that names no realm: Warcraft Logs says which guild it is. */
  const resolve = async (query: string) => {
    setAsking(true);
    try {
      const { path } = await fetchJson<{ path: string }>(`/api/guild?${query}`);
      open(path);
    } catch (err) {
      const message =
        err instanceof ApiError && err.kind === "not_found" ? err.message : describeGuildError(err).body;
      fail("guild", message);
    } finally {
      setAsking(false);
    }
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (busy) return;
    const input = parseGuildInput(guild);
    posthog.capture("guild_searched", { input_kind: input.kind });
    setError(null);

    switch (input.kind) {
      case "guild":
        return open(guildPath(input.ref, input.site));
      case "guild-id":
        return void resolve(new URLSearchParams({ id: String(input.id), ...(input.site && { site: input.site }) }).toString());
      case "report":
        return void resolve(new URLSearchParams({ report: input.code }).toString());
      case "other-link":
        return fail("guild", "That link is to Warcraft Logs, but not to a guild or a log.");
      case "name": {
        if (!input.name) return fail("guild", "Type your guild's name first.");
        if (!realm.trim()) return fail("realm", "Add the realm your guild is on.");
        const ref = makeGuildRef(region, realm, input.name);
        if (!ref) return fail("guild", "That doesn't look like a guild name. Check it, or paste a link to one of its logs.");
        return open(guildPath(ref));
      }
    }
  };

  const field = cn("h-12 text-base", poster && "h-14 px-4 text-lg sm:h-16 md:text-lg");
  const invalid = (name: Field) => (error?.field === name ? true : undefined);
  const describedBy = (name: Field) => (error?.field === name ? errorId : undefined);

  return (
    // Laid out by the room it has, not the window: it also sits inside a narrow
    // error panel when a guild isn't found.
    <form
      onSubmit={handleSubmit}
      noValidate
      data-route-pending={busy || undefined}
      className="@container w-full space-y-2"
    >
      <div className="grid gap-x-2 gap-y-4 @lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)_7rem] @3xl:grid-cols-[minmax(0,2fr)_minmax(0,1fr)_7rem_auto]">
        <div className="space-y-2 @lg:col-span-3 @3xl:col-span-1">
          <label htmlFor={guildId} className="block text-sm font-medium">
            Guild
          </label>
          <Input
            ref={guildRef}
            id={guildId}
            type="text"
            autoComplete="off"
            spellCheck={false}
            aria-invalid={invalid("guild")}
            aria-describedby={describedBy("guild")}
            placeholder="Its name, or a link to one of its logs"
            value={guild}
            onChange={(e) => {
              setGuild(e.target.value);
              setError(null);
            }}
            readOnly={busy}
            className={field}
          />
        </div>
        <div className="space-y-2 @lg:col-span-2 @3xl:col-span-1">
          <label htmlFor={realmId} className="block text-sm font-medium">
            Realm
          </label>
          <Input
            ref={realmRef}
            id={realmId}
            type="text"
            autoComplete="off"
            spellCheck={false}
            aria-invalid={invalid("realm")}
            aria-describedby={describedBy("realm")}
            placeholder="e.g. Dreamscythe"
            value={realm}
            onChange={(e) => {
              setRealm(e.target.value);
              setError(null);
            }}
            readOnly={busy}
            className={field}
          />
        </div>
        <div className="space-y-2">
          <span id={regionId} className="block text-sm font-medium">
            Region
          </span>
          <Select value={region} onValueChange={(v) => setRegion(v as GuildRegion)} disabled={busy}>
            <SelectTrigger
              aria-labelledby={regionId}
              className={cn("w-full data-[size=default]:h-12 text-base", poster && "data-[size=default]:h-14 sm:data-[size=default]:h-16 text-lg")}
            >
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {GUILD_REGIONS.map((r) => (
                <SelectItem key={r} value={r}>
                  {r.toUpperCase()}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <Button
          type="submit"
          size="lg"
          aria-disabled={busy}
          className={cn(
            "press self-end @lg:@max-3xl:col-span-3",
            poster ? "h-14 text-lg font-semibold sm:h-16 @3xl:w-44" : "h-12 @3xl:w-36",
          )}
        >
          {busy ? "Finding…" : "Find guild"}
        </Button>
      </div>
      <div role="alert">
        {error && (
          <p id={errorId} className="flex items-start gap-2 text-sm text-status-bad">
            <CircleAlert aria-hidden className="mt-0.5 size-4 shrink-0" />
            {error.message}
          </p>
        )}
      </div>
    </form>
  );
}
