import { NextResponse } from "next/server";
import { getMostFollowed, getNewestAccounts } from "@/utils/explorerStats";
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
 * an option (Steem has millions), so this lists the two sets that matter:
 *
 * - **newest accounts** — the people who just joined and have the most to gain
 *   from being found, with `created` as their lastmod;
 * - **most-followed accounts** — the profiles users search for by name.
 *
 * Same cost model as the posts sitemap: two SDS calls per hour, one rebuild at
 * a time, `s-maxage` at the edge, and a failed rebuild serves the previous
 * copy rather than an empty urlset.
 *
 * Authors who never appear in either set are still reachable: every post links
 * to its author, and profile pages now render their first page of posts.
 */

export const dynamic = "force-dynamic";

const PER_LIST = 500;
const MAX_PROFILES = 1_000;
const CACHE_TTL_MS = 60 * 60 * 1000;

let cache: { at: number; xml: string } | null = null;
let building: Promise<string> | null = null;

async function build(): Promise<string> {
  const [newest, followed] = await Promise.all([
    getNewestAccounts(PER_LIST).catch(() => []),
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

  // Newest first: their profiles are the ones that did not exist yesterday.
  for (const row of newest) add(row.name, Number(row.created ?? 0));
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
