import { NextResponse } from "next/server";
import { sdsApi } from "@/libs/sds";
import { isAccountName, isPermlink } from "@/utils/steemParams";
import {
  sitemapBaseUrl,
  sitemapResponse,
  toUrlset,
  urlEntry,
} from "@/libs/sitemap-xml";

/**
 * Sitemap of the newest top-level posts.
 *
 * The static `sitemap.xml` lists the pages we control. User content was
 * previously discoverable only through internal links, which is fine for a site
 * with Steemit's age and link mass and not fine for a newer one: Search Console
 * reported "No referring sitemaps detected" for every post it crawled.
 *
 * Cost control is the whole design here:
 *
 * - one SDS request per hour, not per render (`CACHE_TTL_MS`), so the crawl
 *   traffic this invites is not paid for with a request storm;
 * - 500 newest posts, which is a day of content on a busy day and enough for
 *   Google to find the fresh surface;
 * - the response carries `s-maxage`, so Cloudflare serves it and the origin
 *   sees roughly one request an hour;
 * - a failed rebuild serves the previous copy, never an empty sitemap (an
 *   empty urlset tells Google the URLs are gone).
 */

export const dynamic = "force-dynamic";

const MAX_POSTS = 500;
const CACHE_TTL_MS = 60 * 60 * 1000;

let cache: { at: number; xml: string } | null = null;
let building: Promise<string> | null = null;

async function build(): Promise<string> {
  const posts = await sdsApi.getFeedByApiPath(
    "getActivePostsByCreated",
    "steem",
    MAX_POSTS,
    0,
  );

  const seen = new Set<string>();
  const entries: string[] = [];

  for (const post of posts ?? []) {
    const author = String(post.author ?? "").toLowerCase();
    const permlink = String(post.permlink ?? "");
    // Muted content stays out: a sitemap is a recommendation.
    if (post.is_muted || post.is_author_muted) continue;
    if (!isAccountName(author) || !isPermlink(permlink)) continue;

    const loc = `${sitemapBaseUrl}/@${author}/${permlink}`;
    if (seen.has(loc)) continue;
    seen.add(loc);

    entries.push(
      urlEntry(loc, Number(post.last_update || post.created || 0)),
    );
  }

  return toUrlset(entries);
}

export async function GET() {
  const now = Date.now();
  if (cache && now - cache.at < CACHE_TTL_MS) return sitemapResponse(cache.xml);

  // One rebuild at a time: a burst of requests during a rebuild must not fan
  // out into a burst of SDS calls.
  building ??= build()
    .then((xml) => {
      cache = { at: Date.now(), xml };
      return xml;
    })
    .finally(() => {
      building = null;
    });

  try {
    return sitemapResponse(await building);
  } catch (error) {
    console.error("[sitemap-posts] rebuild failed", error);
    // A stale sitemap is better than none, and much better than an empty one.
    if (cache) return sitemapResponse(cache.xml);
    return new NextResponse("sitemap temporarily unavailable", {
      status: 503,
      headers: { "cache-control": "no-store" },
    });
  }
}
