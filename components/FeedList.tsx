"use client";

import { sdsApi } from "@/libs/sds";
import { useEffect, useState, useCallback, useRef } from "react";
import PostCard from "./post/PostCard";
import useFeedLayout from "@/hooks/useFeedLayout";
import InfiniteList from "./InfiniteList";
import {
  FEED_TTL_MS,
  getFeedCache,
  hasFeedCache,
  setFeedCache,
} from "@/libs/feedCache";

export function FeedList({
  apiPath,
  observer = "steem",
  initialData,
}: {
  apiPath: string;
  observer?: string | null;
  /**
   * First page fetched on the server. The SSR HTML therefore contains real
   * post cards (and their links) instead of a spinner, and hydration starts
   * from the same list instead of immediately refetching page one.
   */
  initialData?: Feed[];
}) {
  const { layout, className } = useFeedLayout();
  const cacheKey = `${apiPath}:${observer}`;
  const cachedData = getFeedCache(cacheKey);
  const hasSeed = !!initialData && initialData.length > 0;

  const [feed, setFeed] = useState<Feed[]>(() =>
    cachedData?.feed?.length ? cachedData.feed : initialData ?? [],
  );
  const [loading, setLoading] = useState(
    () => !(cachedData || (initialData && initialData.length > 0)),
  );
  const [loadingMore, setLoadingMore] = useState(false);
  const [offset, setOffset] = useState(
    () => cachedData?.offset || initialData?.length || 0,
  );
  const [hasMore, setHasMore] = useState(() => cachedData?.hasMore ?? true);

  const LIMIT = 16;
  const feedRef = useRef(feed);
  const offsetRef = useRef(offset);
  const isFetching = useRef(false);
  // Which cache key (if any) still needs publishing on the first effect pass.
  const seedCacheKeyRef = useRef<string | null>(hasSeed ? cacheKey : null);

  useEffect(() => {
    feedRef.current = feed;
    offsetRef.current = offset;
  }, [feed, offset]);

  const loadFeed = useCallback(
    async (isMore = false) => {
      if (isMore ? loadingMore : isFetching.current) return;

      const currentOffset = isMore ? offsetRef.current : 0;
      if (isMore) setLoadingMore(true);
      else {
        setLoading(true);
        isFetching.current = true;
      }

      try {
        const result = await sdsApi.getFeedByApiPath(
          apiPath,
          observer,
          LIMIT,
          currentOffset
        );
        const cached = getFeedCache(cacheKey);
        const seenIds = isMore && cached ? cached.seenIds : new Set<string>();

        const uniqueItems = result.filter((item) => {
          const id = item.link_id.toString();
          if (seenIds.has(id)) return false;
          seenIds.add(id);
          return true;
        });

        const updatedFeed = isMore
          ? [...feedRef.current, ...uniqueItems]
          : uniqueItems;
        const newOffset = currentOffset + result.length;
        const hasMoreData = result.length === LIMIT;

        setFeedCache(cacheKey, {
          feed: updatedFeed,
          offset: newOffset,
          hasMore: hasMoreData,
          seenIds,
          at: Date.now(),
        });

        setFeed(updatedFeed);
        setOffset(newOffset);
        setHasMore(hasMoreData);
      } catch (e) {
        console.error("Failed to load feed", e);
        setHasMore(false);
      } finally {
        if (isMore) setLoadingMore(false);
        else {
          setLoading(false);
          isFetching.current = false;
        }
      }
    },
    [apiPath, observer, loadingMore, cacheKey]
  );

  /**
   * Background refresh for a stale cache entry: page one replaces the items it
   * already knows (title, payout, votes) and prepends anything new, so a post
   * published since the last visit appears without a reload and without
   * throwing away the pages the user loaded below it.
   */
  const refresh = useCallback(async () => {
    if (isFetching.current) return;
    isFetching.current = true;
    try {
      const result = await sdsApi.getFeedByApiPath(apiPath, observer, LIMIT, 0);
      const fresh = new Map<number, Feed>();
      for (const item of result) fresh.set(item.link_id, item);

      const current = feedRef.current;
      const currentIds = new Set(current.map((item) => item.link_id));
      const added = result.filter((item) => !currentIds.has(item.link_id));
      const merged = current.length
        ? [...added, ...current.map((item) => fresh.get(item.link_id) ?? item)]
        : result;

      const cached = getFeedCache(cacheKey);
      const seenIds = cached?.seenIds ?? new Set<string>();
      for (const item of result) seenIds.add(item.link_id.toString());

      setFeedCache(cacheKey, {
        feed: merged,
        offset: cached?.offset ?? result.length,
        hasMore: cached?.hasMore ?? result.length === LIMIT,
        seenIds,
        at: Date.now(),
      });

      feedRef.current = merged;
      setFeed(merged);
    } catch (e) {
      console.error("Failed to refresh feed", e);
    } finally {
      isFetching.current = false;
    }
  }, [apiPath, observer, cacheKey]);

  useEffect(() => {
    // The server-rendered list is already on screen — cache it once so tab
    // switches and back-navigation reuse it instead of refetching page one.
    if (seedCacheKeyRef.current === cacheKey && initialData) {
      seedCacheKeyRef.current = null;
      if (!hasFeedCache(cacheKey)) {
        setFeedCache(cacheKey, {
          feed: initialData,
          offset: initialData.length,
          hasMore: true,
          seenIds: new Set(initialData.map((item) => item.link_id.toString())),
          at: Date.now(),
        });
      }
      setLoading(false);
      return;
    }

    const cached = getFeedCache(cacheKey);
    if (!cached) {
      setFeed([]);
      setOffset(0);
      setHasMore(true);
      setLoading(true);
      loadFeed(false);
    } else {
      setFeed(cached.feed);
      setOffset(cached.offset);
      setHasMore(cached.hasMore);
      setLoading(false);
      // Reuse a fresh entry for a minute; refresh a stale one in the
      // background so a new or edited post shows up without a reload.
      feedRef.current = cached.feed;
      if (Date.now() - cached.at > FEED_TTL_MS) void refresh();
    }
  }, [cacheKey, loadFeed, initialData, refresh]);

  return (
    <InfiniteList
      data={feed}
      renderItem={(item, index) => (
        <PostCard
          comment={item}
          key={`${item.link_id}-${index}`}
          layout={layout}
        />
      )}
      hasMore={hasMore}
      isLoading={loading}
      onLoadMore={() => loadFeed(true)}
      isLoadingMore={loadingMore}
      className={className}
      noDataMessage={
        feed.length === 0 && !loading ? "No posts found in this feed" : ""
      }
    />
  );
}
