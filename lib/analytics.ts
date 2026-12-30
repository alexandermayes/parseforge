import type { PostHog, Properties } from "posthog-js";

type Send = (client: PostHog) => void;

/**
 * PostHog for the rest of the app, without its 200 KB in the page's first load.
 * `PostHogProvider` fetches the library once the page is up and connects it here.
 *
 * Until then events wait in memory, and what becomes of them follows consent. Where none
 * is needed they are sent, after the first page view. Where it is, they are discarded as
 * soon as that is known, which is what the library itself does with an event it is given
 * before someone has chosen.
 */
let client: PostHog | null = null;
let waiting: Send[] | null = [];

function send(event: Send): void {
  if (client) event(client);
  else waiting?.push(event);
}

/** Sends everything from here on straight to PostHog, starting with what has waited. */
export function connectAnalytics(connected: PostHog): void {
  if (client) return;
  client = connected;
  const events = waiting ?? [];
  waiting = null;
  events.forEach((event) => event(connected));
}

/** Drops what has waited, and anything else until PostHog is connected. */
export function discardWaitingEvents(): void {
  waiting = null;
}

const posthog = {
  capture: (event: string, properties?: Properties) => send((ph) => void ph.capture(event, properties)),
  captureException: (error: unknown, properties?: Properties) => send((ph) => void ph.captureException(error, properties)),
};

export default posthog;
