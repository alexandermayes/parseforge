// Bot-local observability, duplicated (not imported) from the root app's
// `lib/observability.ts`. The bot is a separate npm package built by its own
// Dockerfile (which only COPYs `bot/src`), so it can never import from the
// root app's `lib/` — see D-02 / D-07 boundary in 05.1-CONTEXT.md. Keep this
// file's shape in sync with `lib/observability.ts` by hand.
//
// Emits one structured JSON line per event so metrics are queryable in
// Railway logs with zero added latency and no dependencies. The shape is
// intentionally flat and low-cardinality: never a Discord user id, username,
// token, or raw message text (OPS-01 substitution for a Discord bot).

type LogValue = string | number | boolean | null | undefined;
export type LogProps = Record<string, LogValue>;

export function logEvent(event: string, props: LogProps = {}): void {
  try {
    // The event name lives under `metric` (filter logs by `"metric":`). Props
    // are spread last but can't clobber the marker since the key differs from
    // any prop name.
    console.log(JSON.stringify({ metric: event, ...props }));
  } catch {
    // Observability must never break the bot.
  }
}
