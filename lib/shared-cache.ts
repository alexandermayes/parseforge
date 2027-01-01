import { unstable_cache } from "next/cache";

/**
 * `unstable_cache`, for an answer that pages and API routes both use.
 *
 * Next puts the loader's compiled source in the key. Pages and API routes are
 * bundled apart, and the two copies of a loader come out with different
 * variable names, so neither would find what the other saved. Here the key is
 * `keyParts` alone.
 *
 * Saved answers outlive a deploy, and new code reads them too: change
 * `keyParts` whenever the shape of the answer changes.
 */
export function sharedCache<T>(
  load: () => Promise<T>,
  keyParts: [name: string, ...rest: string[]],
  options: { revalidate: number },
): () => Promise<T> {
  const loader = Object.assign(() => load(), { toString: () => keyParts[0] });
  return unstable_cache(loader, keyParts, options);
}
