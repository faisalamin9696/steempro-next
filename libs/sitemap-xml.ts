import { NextResponse } from "next/server";

/**
 * Helpers shared by the sitemap routes.
 *
 * Both files are built the same way — escape the URLs, one `<url>` per entry,
 * wrap in a `<urlset>`, answer with a long edge cache — so the pieces live in
 * one place and the two files cannot drift on escaping or headers.
 */

const BASE_URL = (
  process.env.NEXT_PUBLIC_BASE_URL || "https://www.steempro.com"
).replace(/\/+$/, "");

export const sitemapBaseUrl = BASE_URL;

export function escapeXml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

/** One `<url>` entry; `lastmodSeconds` is Unix seconds, 0 to omit it. */
export function urlEntry(
  loc: string,
  lastmodSeconds = 0,
  priority = "0.6",
): string {
  const stamp =
    lastmodSeconds > 0
      ? `\n    <lastmod>${new Date(lastmodSeconds * 1000).toISOString()}</lastmod>`
      : "";
  return [
    "  <url>",
    `    <loc>${escapeXml(loc)}</loc>${stamp}`,
    "    <changefreq>weekly</changefreq>",
    `    <priority>${priority}</priority>`,
    "  </url>",
  ].join("\n");
}

export function toUrlset(entries: string[]): string {
  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    ...entries,
    "</urlset>",
    "",
  ].join("\n");
}

/** Served for an hour at the edge, with a stale window while it rebuilds. */
export function sitemapResponse(xml: string, status = 200): NextResponse {
  return new NextResponse(xml, {
    status,
    headers: {
      "content-type": "application/xml; charset=utf-8",
      "cache-control": "public, s-maxage=3600, stale-while-revalidate=600",
    },
  });
}
