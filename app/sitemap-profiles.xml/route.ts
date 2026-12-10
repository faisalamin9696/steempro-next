import { NextResponse } from "next/server";
import { sdsApi } from "@/libs/sds";
import { getMostFollowed } from "@/utils/explorerStats";
import { isAccountName } from "@/utils/steemParams";
import {
  sitemapBaseUrl,
  sitemapResponse,
  toUrlset,
  urlEntry,
} from "@/libs/sitemap-xml";

/**
 * Sitemap of profile pages.
 *
 * Profiles are the other half of the content surface: a post page is worth
 * little if the author behind it is not indexed. Listing every account is not
 * an option (Steem has millions), and listing *new* accounts is not an option
 * either — a profile created five minutes ago is empty, and a sitemap full of
 * empty pages is a quality signal against us.
 *
 * So the file is built from accounts that demonstrably have something to show:
 *
 * - **authors of the newest 500 posts** — every one of them posted recently,
 *   with the newest post's timestamp as lastmod;
 * - **most-followed accounts** — the profiles users look up by name.
 *
 * Muted authors are excluded. Same cost model as the posts sitemap: two SDS
 * calls per hour, one rebuild at a time, `s-maxage` at the edge, and a failed
 * rebuild serves the previous copy rather than an empty urlset.
 *
 * Accounts outside these sets are still reachable: every post links to its
 * author, and profiles render their first page of posts.
 */

export const dynamic = "force-dynamic";

const RECENT_POSTS = 500;
const PER_LIST = 500;
const MAX_PROFILES = 1_000;
const CACHE_TTL_MS = 60 * 60 * 1000;

let cache: { at: number; xml: string } | null = null;
let building: Promise<string> | null = null;

async function build(): Promise<string> {
  const [posts, followed] = await Promise.all([
    sdsApi
      .getFeedByApiPath("getActivePostsByCreated", "steem", RECENT_POSTS, 0)
      .catch(() => [] as Feed[]),
    getMostFollowed(PER_LIST).catch(() => []),
  ]);

  const seen = new Set<string>();
  const entries: string[] = [];

  const add = (name: unknown, lastmodSeconds = 0) => {
    const account = String(name ?? "").toLowerCase();
    if (!isAccountName(account) || seen.has(account)) return;
    if (entries.length >= MAX_PROFILES) return;
    seen.add(account);
    entries.push(urlEntry(`${sitemapBaseUrl}/@${account}`, lastmodSeconds));
  };

  // Newest activity first: an author with a post from ten minutes ago is the
  // profile most worth re-crawling today.
  const authors = new Map<string, number>();
  for (const post of posts ?? []) {
    if (post.is_muted || post.is_author_muted) continue;
    const account = String(post.author ?? "").toLowerCase();
    if (!isAccountName(account)) continue;
    const created = Number(post.created ?? 0);
    authors.set(account, Math.max(authors.get(account) ?? 0, created));
  }

  for (const [account, created] of [...authors.entries()].sort(
    (a, b) => b[1] - a[1],
  )) {
    add(account, created);
  }

  for (const row of followed) add(row.name);

  return toUrlset(entries);
}

export async function GET() {
  const now = Date.now();
  if (cache && now - cache.at < CACHE_TTL_MS) return sitemapResponse(cache.xml);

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
    console.error("[sitemap-profiles] rebuild failed", error);
    if (cache) return sitemapResponse(cache.xml);
    return new NextResponse("sitemap temporarily unavailable", {
      status: 503,
      headers: { "cache-control": "no-store" },
    });
  }
}
