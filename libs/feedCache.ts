/**
 * In-tab cache for feed lists.
 *
 * Kept out of the component so a publish/edit flow can invalidate it without
 * importing the feed UI. The previous version was a module-level Map with no
 * timestamp and no refetch: once a feed had loaded, navigating back to it
 * showed the same posts for the rest of the tab's life, so a post published
 * after the first visit never appeared until a full reload.
 */

export type FeedCacheEntry = {
  feed: Feed[];
  offset: number;
  hasMore: boolean;
  seenIds: Set<string>;
  /** When this entry was written; freshness is measured against it. */
  at: number;
};

/** A feed may be reused for a minute, then it is refreshed in the background. */
export const FEED_TTL_MS = 60_000;

const cache = new Map<string, FeedCacheEntry>();

export function getFeedCache(key: string): FeedCacheEntry | undefined {
  return cache.get(key);
}

export function hasFeedCache(key: string): boolean {
  return cache.has(key);
}

export function setFeedCache(key: string, entry: FeedCacheEntry): void {
  cache.set(key, entry);
}

/**
 * Drop every cached feed. Called after a post or comment is published or
 * edited, so the next feed view fetches page one instead of replaying an
 * older list.
 */
export function bustFeedCache(): void {
  cache.clear();
}
