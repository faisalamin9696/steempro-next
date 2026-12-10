import type { MetadataRoute } from "next";

/**
 * Crawl policy: the crawlers that send search traffic may index the site,
 * everything else is refused.
 *
 * The reasoning is cost, not secrecy. Every additional crawler is CPU, memory
 * and bandwidth spent on a request that never becomes a visitor: model training
 * corpora, answer-engine indexes, rank trackers. Those costs showed up as load
 * on the origin, and the origin is the part of this stack that is hardest to
 * scale. So the allow-list is exactly the search engines that bring humans.
 *
 * The trade-off, stated so nobody re-litigates it later: blocking the AI
 * retrieval agents (`OAI-SearchBot`, `ChatGPT-User`, `PerplexityBot`,
 * `Claude-User`, …) also keeps the site out of ChatGPT/Perplexity/Claude
 * answers. That is a deliberate choice — Google rankings first, AI citations
 * later — and reversing it means moving those agents into `SEARCH_ENGINES`'
 * position, not just editing one line in `llms.txt`.
 *
 * robots.txt is advisory — a scraper in a datacentre can ignore it — so this is
 * not a security control. The Cloudflare rule is what actually enforces the
 * policy at the edge; this file keeps the two telling the same story.
 */

// Trailing slash is stripped: this value is concatenated into the Sitemap
// line, and `…//sitemap.xml` is a 404 that silently costs the whole file.
const baseUrl = (
  process.env.NEXT_PUBLIC_BASE_URL || "https://www.steempro.com"
).replace(/\/+$/, "");

/**
 * Paths no crawler needs. `/*?*` keeps query-parameter permutations — search
 * pages, tracking links, sort orders — out of the index, where they would
 * compete with the canonical URL for the same content.
 */
const NOT_FOR_CRAWLERS = ["/api/", "/settings/", "/schedules/", "/submit", "/*?*"];

/**
 * The only invited crawlers. These are the ones that turn into search traffic
 * and therefore into visitors; the group is explicit so that tightening the
 * wildcard group can never drop the site out of Bing, DuckDuckGo or Yandex.
 *
 * Social unfurlers (Twitterbot, facebookexternalhit, Slackbot, Discordbot,
 * LinkedInBot, TelegramBot, WhatsApp) are deliberately *not* listed: they fall
 * under the wildcard group, and blocking them only breaks link previews.
 */
const SEARCH_ENGINES = ["Googlebot", "Bingbot", "DuckDuckBot", "YandexBot"];

/**
 * Everything that indexes or scrapes the site without sending search traffic.
 *
 * - model training and dataset building (`GPTBot`, `ClaudeBot`, `CCBot`, …);
 *   `Google-Extended` and `Applebot-Extended` are the training opt-outs and do
 *   not touch Search or Siri;
 * - answer-engine retrieval (`OAI-SearchBot`, `ChatGPT-User`, `PerplexityBot`,
 *   …) — blocked for cost, see the note at the top;
 * - search engines that do not serve this audience (`Baiduspider`, `PetalBot`),
 *   matching the edge rule so the two layers agree.
 */
const BLOCKED_AI_AND_SEARCH = [
  // training / corpora
  "GPTBot",
  "ClaudeBot",
  "anthropic-ai",
  "Google-Extended",
  "Google-CloudVertexBot",
  "Applebot-Extended",
  "CCBot",
  "Bytespider",
  "meta-externalagent",
  "meta-externalfetcher",
  "Amazonbot",
  "cohere-ai",
  "DeepSeekBot",
  "MistralAI-User",
  "YouBot",
  "AI2Bot",
  "Ai2Bot-Dolma",
  "Diffbot",
  "ImagesiftBot",
  "Timpibot",
  "omgili",
  "omgilibot",
  "Webzio-Extended",
  "Kangaroo Bot",
  "FriendlyCrawler",
  "ICC-Crawler",
  "img2dataset",
  "VelenPublicWebCrawler",
  "PiplBot",
  "wpbot",
  "ISSCyberRiskCrawler",
  // answer-engine retrieval
  "OAI-SearchBot",
  "ChatGPT-User",
  "PerplexityBot",
  "Perplexity-User",
  "Claude-User",
  "Claude-SearchBot",
  "DuckAssistBot",
  // search engines outside this audience (blocked at the edge too)
  "Baiduspider",
  "PetalBot",
];

/** Rank trackers, backlink indexes, site-audit tools, ad-tech data brokers. */
const SEO_AND_MARKETING = [
  "AhrefsBot",
  "SemrushBot",
  "DotBot",
  "MJ12bot",
  "DataForSeoBot",
  "BLEXBot",
  "Barkrowler",
  "Screaming Frog SEO Spider",
  "serpstatbot",
  "ZoominfoBot",
  "LinkpadBot",
  "MegaIndex",
  "Rogerbot",
  "SiteAuditBot",
  "SeobilityBot",
  "SEOkicks",
  "GrapeshotCrawler",
  "Scrapy",
];

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: SEARCH_ENGINES,
        allow: "/",
        disallow: NOT_FOR_CRAWLERS,
        crawlDelay: 5,
      },
      {
        // Everything not named above. Kept permissive so ordinary clients —
        // unfurlers, feed readers, the odd niche search engine — still work;
        // it only enforces the paths above.
        userAgent: "*",
        allow: "/",
        disallow: NOT_FOR_CRAWLERS,
        crawlDelay: 5,
      },
      {
        userAgent: BLOCKED_AI_AND_SEARCH,
        disallow: "/",
      },
      {
        userAgent: SEO_AND_MARKETING,
        disallow: "/",
      },
    ],
    // Two files: the pages we control, and the fresh user content. Google
    // reported "No referring sitemaps detected" for every post before this.
    sitemap: [
      `${baseUrl}/sitemap.xml`,
      `${baseUrl}/sitemap-posts.xml`,
      `${baseUrl}/sitemap-profiles.xml`,
    ],
  };
}
