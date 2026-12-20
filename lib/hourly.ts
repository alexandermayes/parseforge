import { unstable_cache } from "next/cache";

// Shared data for pages that are rebuilt at most once an hour.
//
// lib/kv-cache.ts reads Redis uncached, as locks, rate limits and the Discord
// marker need. But one uncached read while a static page renders makes Next
// render that page on every request, and only where Redis is configured, so a
// local build never shows it. Inside `unstable_cache` uncached reads are
// allowed, so a static page loads anything from Redis through `hourly`.

const HOUR_SEC = 60 * 60;
const RETRY_SEC = 5 * 60;

/** `complete: false` means a lookup failed, so `value` is worse than it should be. */
export interface Loaded<T> {
  value: T;
  complete: boolean;
}

class Incomplete<T> extends Error {
  constructor(
    key: string,
    readonly value: T,
  ) {
    super(`${key}: a lookup failed`);
  }
}

// A page lives as long as the shortest-lived entry it reads, so reading this
// one gets the page rebuilt in minutes.
const rebuildSoon = unstable_cache(async () => true, ["rebuild-soon"], { revalidate: RETRY_SEC });

/**
 * Run `load` at most once an hour and share the result.
 *
 * An incomplete result never replaces a complete one: Next keeps serving the
 * saved value when a reload throws, and tries again an hour later. With nothing
 * saved yet, the page gets the incomplete value and is rebuilt in five minutes.
 *
 * The saved value outlives a deploy. `load`'s source is part of the key, so
 * build the value's shape inside `load`, and new code never reads an old shape.
 */
export function hourly<T>(key: string, load: () => Promise<Loaded<T>>): () => Promise<T> {
  const saved = unstable_cache(
    async () => {
      const { value, complete } = await load();
      if (!complete) throw new Incomplete(key, value);
      return value;
    },
    [key, load.toString()],
    { revalidate: HOUR_SEC },
  );

  return async () => {
    try {
      return await saved();
    } catch (err) {
      if (!(err instanceof Incomplete)) throw err;
      console.error(`[hourly] ${err.message}, and nothing is saved. Trying again in ${RETRY_SEC / 60} minutes.`);
      await rebuildSoon();
      return err.value as T;
    }
  };
}
