import type { NextConfig } from "next";
import createNextIntlPlugin from "next-intl/plugin";

const withNextIntl = createNextIntlPlugin();

const nextConfig: NextConfig = {
  reactCompiler: true,
  cacheComponents: false,
  experimental: {
    turbopackFileSystemCacheForDev: true,
  },
  // The framework version is a free hint for scanners; nothing needs it.
  poweredByHeader: false,
  // Shipping source maps to the browser exposes your full source to anyone
  // and inflates every JS payload — keep them out of production bundles.
  productionBrowserSourceMaps: false,
  transpilePackages: ["lottie-react", "lottie-web", "lucide-react", "next"],
  allowedDevOrigins:['192.168.1.100'],
  images: {
    // `unoptimized` is deliberate, not an oversight:
    //  - every post image and avatar is proxied through steemitimages, which
    //    already resizes (`?width=…&format=match`); letting Next re-proxy
    //    would fetch and re-encode the same bytes a second time for no
    //    visible gain,
    //  - with `remotePatterns.hostname: "*"`, enabling the optimizer would
    //    expose `/_next/image?url=…` as an open proxy for any https host.
    // The local assets are small enough not to need it: the navbar logo is
    // 5 KB, and `opengraph-image.jpg` is only ever fetched by crawlers.
    //
    // `qualities` was removed alongside this: it only applies to the
    // optimizer, so with `unoptimized: true` it was dead configuration.
    unoptimized: true,
    remotePatterns: [
      {
        protocol: "https",
        hostname: "*",
        port: "",
      },
    ],
  },

  async headers() {
    // No CSP yet: it needs an inventory of every third-party script, and a
    // wrong policy silently breaks the app. These are the headers that cost
    // nothing and close the loudest Lighthouse best-practices flags.
    return [
      {
        source: "/:path*",
        headers: [
          // No includeSubDomains: `database.steempro.com` and friends are
          // managed separately, and this is hard to take back once set.
          { key: "Strict-Transport-Security", value: "max-age=31536000" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          {
            key: "Permissions-Policy",
            value: "camera=(), microphone=(), geolocation=(), payment=()",
          },
        ],
      },
    ];
  },

  async redirects() {
    return [
      // `/community/hive-160125` is the intuitive URL people paste and link;
      // the canonical form is the feed path. Answer with one 308 instead of a
      // 404 that used to lose the link entirely.
      {
        source: "/community/hive-:tag",
        destination: "/trending/hive-:tag",
        permanent: true,
      },
    ];
  },

  async rewrites() {
    return [
      // profile mapping without tab
      {
        source: "/@:username",
        destination: "/profile/:username/blog",
      },

      // profile mapping with tab
      {
        source:
          "/@:username/:tab(blog|posts|comments|replies|friends|wallet|notifications|communities|settings|shorts)",
        destination: "/profile/:username/:tab",
      },
      // shorts mapping
      {
        source: "/shorts/@:author/:permlink",
        destination: "/shorts/:author/:permlink",
      },

      // games mapping
      {
        source: "/GAMES",
        destination: "/games",
      },

      // post mapping without tag
      {
        source: "/@:author/:permlink",
        destination: "/post/:author/:permlink",
      },

      // post mapping with tag
      {
        source: "/:category/@:author/:permlink",
        destination: "/post/:author/:permlink",
      },

      // community mapping
      {
        source:
          "/:category(created|trending|hot|payout|about|pinned|roles|log|popular|stats)/hive-:tag",
        destination: "/community/:tag/:category",
      },

      // tag mapping
      {
        source: "/:category(created|trending|hot|payout|popular)/:tag",
        destination: "/category/:category/:tag",
      },

      // home mapping without category
      {
        source: "/",
        destination: "/home/trending",
      },

      // home mapping with category
      {
        source: "/:category(created|trending|hot|payout|popular)",
        destination: "/home/:category",
      },

      // about page uppercase handle
      {
        source: "/ABOUT",
        destination: "/about",
      },

      // proposal page uppercase handle
      {
        source: "/PROPOSALS",
        destination: "/proposals",
      },

      // proposal page uppercase handle
      {
        source: "/PROPOSALS/:id",
        destination: "/proposals/:id",
      },

      // settings page uppercase handle
      {
        source: "/SETTINGS",
        destination: "/settings",
      },

      // policy page uppercase handle
      {
        source: "/PRIVACY-POLICY",
        destination: "/privacy-policy",
      },

      // communities page uppercase handle
      {
        source: "/COMMUNITIES",
        destination: "/communities",
      },

      // schedules page uppercase handle
      {
        source: "/SCHEDULES",
        destination: "/schedules",
      },
    ];
  },
};

export default withNextIntl(nextConfig);
