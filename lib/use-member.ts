"use client";

import { useSyncExternalStore } from "react";
import useSWR from "swr";
import type { Me } from "@/app/api/me/route";
import { fetchJson } from "./api-error";
import { memberState, type MemberState } from "./member-cookie";

const CHANGED = "pf-member-changed";

function subscribe(onChange: () => void) {
  window.addEventListener(CHANGED, onChange);
  return () => window.removeEventListener(CHANGED, onChange);
}

/** Whether this browser belongs to a supporter, at once and without a request. Null when nobody is signed in. */
export function useMemberState(): MemberState | null {
  return useSyncExternalStore(
    subscribe,
    () => memberState(document.cookie),
    () => null,
  );
}

async function load(url: string, init?: RequestInit): Promise<Me> {
  const me = await fetchJson<Me>(url, init);
  // The answer sets the cookie the hook above reads.
  window.dispatchEvent(new Event(CHANGED));
  return me;
}

/** Who is signed in. Asks the server once a visit, which keeps the supporter role up to date. */
export function useMe() {
  const signedIn = useMemberState() !== null;
  const { data, mutate } = useSWR<Me>(signedIn ? "/api/me" : null, (url: string) => load(url), {
    revalidateOnFocus: false,
    revalidateOnReconnect: false,
    shouldRetryOnError: false,
  });
  return {
    me: data,
    /** Asks Discord again now, for someone who has just subscribed. */
    checkAgain: () => mutate(load("/api/me?refresh=1"), { revalidate: false }),
    signOut: () => mutate(load("/api/auth/signout", { method: "POST" }), { revalidate: false }),
  };
}
