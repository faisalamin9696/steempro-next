import { extractBodySummary } from "./extractContent";
import { ResolvingMetadata } from "next";
import { getResizedAvatar, getThumbnail } from "./image";
import { sdsApi } from "@/libs/sds";

const BASE_URL = process.env.NEXT_PUBLIC_BASE_URL || "https://www.steempro.com";

const DEFAULT_DESCRIPTION =
  "SteemPro is a decentralized social media platform powered by the Steem blockchain. Explore trending discussions, join vibrant communities, and share your unique perspective.";

const DEFAULT_IMAGE = `${BASE_URL}/opengraph-image.jpg`;

/** Homepage copy: a product statement, not a tab name. */
const HOME_TITLE = "SteemPro — Blogging & Social on the Steem Blockchain";
const HOME_DESCRIPTION =
  "Read, publish and earn on the Steem blockchain. Trending posts, communities, wallets and games in one app — your content, your keys.";

/**
 * Google truncates a description around 155–160 characters. Trimming here
 * keeps the useful part inside the snippet instead of letting the crawler cut
 * it mid-word, and it applies to every template at once.
 */
export const clampDescription = (text: string, max = 158): string => {
  const clean = (text || "").replace(/\s+/g, " ").trim();
  if (clean.length <= max) return clean;
  const cut = clean.slice(0, max - 1);
  const boundary = cut.replace(/[\s,;:.!?–—-]+\S*$/, "");
  return `${(boundary.length > max * 0.6 ? boundary : cut).trimEnd()}…`;
};

/**
 * Titles get " | SteemPro" appended by the root template, so a post title has
 * to stay under ~50 to survive inside the ~60-character SERP window.
 */
export const clampTitle = (text: string, max = 50): string => {
  const clean = (text || "").replace(/\s+/g, " ").trim();
  if (clean.length <= max) return clean;
  return `${clean.slice(0, max - 1).replace(/[\s,;:.!?–—-]+\S*$/, "").trimEnd()}…`;
};

/**
 * Static metadata for the `/tools/*` routes. Each of these routes is a static
 * segment, so it needs its own `layout.tsx` exporting metadata — otherwise the
 * root layout's metadata leaks down and every tool page ends up with the same
 * (wrong) canonical, i.e. `/tools`.
 */
const TOOL_PAGES: Record<string, { title: string; description: string }> = {
  "account-creation": {
    title: "Create a Steem Account",
    description:
      "Claim and create new Steem accounts using your account creation tokens, right from SteemPro Tools.",
  },
  "account-health-check": {
    title: "Steem Account Health Check",
    description:
      "Run a comprehensive audit of your Steem account: key hierarchy, authorities, recovery settings, resource credits and voting power.",
  },
  "author-statistic-report": {
    title: "Author Statistic Report",
    description:
      "Analyze any author's post performance, payouts and engagement over a date range on the Steem blockchain.",
  },
  "batch-commenting": {
    title: "Batch Commenting",
    description:
      "Auto-comment on the latest posts of multiple users at once with customizable templates.",
  },
  "batch-transfer": {
    title: "Batch Transfer",
    description:
      "Send Steem or SBD to multiple accounts at once efficiently — paste a list and transfer in a single confirmation.",
  },
  "batch-voting": {
    title: "Batch Voting",
    description:
      "Vote on multiple posts simultaneously to maximize your curation efficiency on the Steem blockchain.",
  },
  "community-report": {
    title: "Community Report",
    description:
      "Generate statistical analysis and markdown reports for any Steem community, including active authors and payouts.",
  },
};

export const getMetadata = {
  home: (category: string) => {
    category = category?.toLowerCase();
    if (!category) category = "trending";
    const isHome = category === "trending";
    const capCat = category.charAt(0).toUpperCase() + category.slice(1);
    // The homepage is the one page that has to describe the product, not a
    // tab. "Trending topics" competed for nothing; the deeper feeds keep the
    // tab wording, where it is accurate.
    const pageTitle = isHome
      ? HOME_TITLE
      : `${capCat} topics`;
    const pageDescription = isHome
      ? HOME_DESCRIPTION
      : clampDescription(
          `Explore ${category} discussions on a user-owned social network. ${capCat} topics cover a wide range of interests and perspectives, providing valuable insights and lively conversations.`,
        );
    const url = isHome ? BASE_URL : `${BASE_URL}/${category}`;

    return {
      title: pageTitle,
      description: pageDescription,
      alternates: {
        canonical: url,
      },
      openGraph: {
        type: "website",
        siteName: "SteemPro",
        title: pageTitle,
        description: pageDescription,
        url: url,
        images: [DEFAULT_IMAGE],
      },
      twitter: {
        card: "summary_large_image",
        title: pageTitle,
        description: pageDescription,
        images: [DEFAULT_IMAGE],
      },
    };
  },
  profileAsync: async (username: string, tab: string) => {
    username = username?.toLowerCase();
    tab = tab?.toLowerCase() || "blog";

    // Malformed and unknown handles both reject here; a rejected
    // `generateMetadata` fails the whole route with a 500, so the failure is
    // folded into the "no profile data" branch below.
    const result = await sdsApi.getAccountExt(username).catch(() => undefined);
    if (!result) {
      return getMetadata.profileSync(username, tab, {} as any);
    }
    const { name, about } =
      JSON.parse(result.posting_json_metadata || "{}")?.profile ?? {};
    const capTab = tab.charAt(0).toUpperCase() + tab.slice(1);
    const pageTitle = !!name
      ? `${name} (@${username}) - ${capTab} on the Decentralized Web`
      : `@${username} - ${capTab} on the Decentralized Web`;
    const pageDescription = clampDescription(about || DEFAULT_DESCRIPTION);
    const url = `https://www.steempro.com/@${username}`;
    const image = getResizedAvatar(username, "large");

    const keywords = [
      `SteemPro @${username}`,
      `${tab} by @${username}`,
      `${username}'s SteemPro profile`,
      `SteemPro user ${username}`,
      `decentralized ${tab} content`,
      `Steem ${tab} by ${username}`,
      `blockchain blogging profile`,
      `crypto social posts by ${username}`,
      `${username} ${tab} on SteemPro`,
      `Web3 creator ${username}`,
    ];
    return {
      title: pageTitle,
      description: pageDescription,
      keywords: keywords,
      alternates: {
        canonical: url,
      },
      openGraph: {
        title: pageTitle,
        description: pageDescription,
        url: url,
        images: [image],
      },
      twitter: {
        card: "summary_large_image",
        title: pageTitle,
        description: pageDescription,
        images: [image],
      },
    };
  },
  profileSync: (username: string, tab: string, account: AccountExt) => {
    username = username?.toLowerCase();
    tab = tab?.toLowerCase();
    if (!tab) {
      tab = "blog";
    }
    const { name, about, website } =
      JSON.parse(account?.posting_json_metadata || "{}")?.profile ?? {};
    const capCat = tab.charAt(0).toUpperCase() + tab.slice(1);
    const pageTitle = !!name
      ? `${name} (@${username}) - ${capCat} on the Decentralized Web`
      : `@${username} - ${capCat} on the Decentralized Web`;
    const pageDescription = clampDescription(about || DEFAULT_DESCRIPTION);
    const url = `https://www.steempro.com/@${username}`;
    const image = getResizedAvatar(username, "large");

    const keywords = [
      `SteemPro @${username}`,
      `${tab} by @${username}`,
      `${username}'s SteemPro profile`,
      `SteemPro user ${username}`,
      `decentralized ${tab} content`,
      `Steem ${tab} by ${username}`,
      `blockchain blogging profile`,
      `crypto social posts by ${username}`,
      `${username} ${tab} on SteemPro`,
      `Web3 creator ${username}`,
    ];
    return {
      title: pageTitle,
      description: pageDescription,
      keywords: keywords,
      alternates: {
        canonical: url,
      },
      openGraph: {
        title: pageTitle,
        description: pageDescription,
        url: url,
        images: [image],
      },
      twitter: {
        card: "summary_large_image",
        title: pageTitle,
        description: pageDescription,
        images: [image],
      },
    };
  },
  category: (category: string, tag: string) => {
    category = category?.toLowerCase();
    tag = tag?.toLowerCase();
    // const capCat = category.charAt(0).toUpperCase() + category.slice(1);
    const pageTitle = `Latest #${tag} ${category} topics on the Internet`;
    const pageDescription = `Explore the latest ${category} discussions and topics related to #${tag} on the internet. Stay updated with the most recent conversations and insights.`;
    const url = `https://www.steempro.com/${category}/${tag}`;

    const keywords = [
      `SteemPro ${tag} ${category} content`,
      `Latest ${category} discussions on SteemPro`,
      `SteemPro #${tag} ${category} conversations`,
      `Insightful ${category} posts on SteemPro`,
      `Trending ${category} topics on SteemPro #${tag}`,
      `Popular ${category} debates – SteemPro ${tag}`,
      `SteemPro ${category} analysis & updates`,
      `#${tag} ${category} news from SteemPro`,
      `Engaging ${category} discussions – SteemPro ${tag}`,
    ];
    return {
      title: pageTitle,
      description: pageDescription,
      keywords,
      alternates: {
        canonical: url,
      },
      openGraph: {
        title: pageTitle,
        description: pageDescription,
        url: url,
        images: [DEFAULT_IMAGE],
      },
      twitter: {
        card: "summary_large_image",
        title: pageTitle,
        description: pageDescription,
        images: [DEFAULT_IMAGE],
      },
    };
  },
  communities: () => {
    const pageTitle = `Communities on SteemPro - Join Engaging Discussions`;
    const pageDescription = `Explore diverse communities on SteemPro, a user-owned social network. Join engaging discussions, share your passions, and connect with like-minded individuals.`;
    const url = "https://www.steempro.com/communities";

    return {
      title: pageTitle,
      description: pageDescription,
      keywords: [
        "SteemPro communities",
        "user-owned social network",
        "engaging discussions",
        "connect with like-minded individuals",
        "share your passions",
        "diverse communities",
        "blockchain social network",
        "decentralized social media",
        "crypto social network",
        "SteemPro platform",
      ],
      alternates: {
        canonical: url,
      },
      openGraph: {
        title: pageTitle,
        description: pageDescription,
        url: url,
        images: [DEFAULT_IMAGE],
      },
      twitter: {
        card: "summary_large_image",
        title: pageTitle,
        description: pageDescription,
        images: [DEFAULT_IMAGE],
      },
    };
  },
  market: () => {
    const pageTitle = `Steem Market — Trade STEEM, SBD & NFTs`;
    const pageDescription = clampDescription(
      `Explore the SteemPro Market – a decentralized marketplace to trade digital assets, tokens, NFTs, and services on the Steem blockchain. Fast, secure, and user-driven.`,
    );
    const url = "https://www.steempro.com/market";

    return {
      title: pageTitle,
      description: pageDescription,
      keywords: [
        "steempro market",
        "steem marketplace",
        "steem blockchain trading",
        "steem nft",
        "steem token sale",
        "digital assets steem",
        "steem commerce",
        "decentralized marketplace",
        "steem market app",
        "steempro buy sell",
      ],
      alternates: {
        canonical: url,
      },
      openGraph: {
        title: pageTitle,
        description: pageDescription,
        url: url,
        images: [DEFAULT_IMAGE],
      },
      twitter: {
        card: "summary_large_image",
        title: pageTitle,
        description: pageDescription,
        images: [DEFAULT_IMAGE],
      },
    };
  },

  postAsync: async (author: string, permlink: string) => {
    author = author?.toLowerCase();
    permlink = permlink?.toLowerCase();
    // Same rule as `profileAsync`: an invalid or missing post falls back to
    // generic metadata instead of rejecting the metadata promise.
    const result = await sdsApi.getPost(author, permlink).catch(() => undefined);
    if (!result || result.link_id === 0) {
      const pageTitle = author ? `@${author}'s post` : "Post Not Found";
      return {
        title: pageTitle,
        description: DEFAULT_DESCRIPTION,
        keywords: [],
        thumbnail: DEFAULT_IMAGE,
        alternates: {
          canonical: `https://www.steempro.com/@${author}/${permlink}`,
        },
        openGraph: {
          title: pageTitle,
          description: DEFAULT_DESCRIPTION,
          url: `https://www.steempro.com/@${author}/${permlink}`,
          images: [DEFAULT_IMAGE],
        },
        twitter: {
          card: "summary_large_image",
          title: pageTitle,
          description: DEFAULT_DESCRIPTION,
          images: [DEFAULT_IMAGE],
        },
      };
    }
    const isReply = result?.depth > 0;

    const thumbnail = isReply
      ? getResizedAvatar(result?.author, "small")
      : // Width-only: steemitimages' mode=fit STRETCHES the pixels to fill
        // the box whenever both width and height are forced, so the previous
        // "640x480" squashed every wide banner (e.g. a 1648x631 source) into
        // a distorted 4:3 card. Omitting the height preserves the source
        // aspect ratio — the same "640x0" jsonld.ts already uses. 1200 wide
        // rather than 640 because this feeds summary_large_image cards.
        getThumbnail(result.json_images, "1200x0");
    const pageTitle = clampTitle(
      isReply ? `RE: ${result?.root_title ?? ""}` : String(result?.title ?? ""),
    ) || "Untitled post";
    const pageDescription = clampDescription(
      (extractBodySummary(result?.body, 250, isReply) || "Untitled post") +
        " by " +
        (result?.author || "unknown"),
    );
    const url = `https://www.steempro.com/@${author}/${permlink}`;

    const keywords = [
      `SteemPro @${result.author}`,
      `${result.title} post`,
      `post by @${result.author}`,
      `content from ${result.author} on SteemPro`,
      `${result.author}'s blockchain blog`,
      `decentralized blogging on SteemPro`,
      `Steem blockchain post`,
      `crypto social content`,
      `web3 blogging platform`,
      `SteemPro content by ${result.author}`,
      `@${result.author} SteemPro posts`,
    ];
    return {
      title: pageTitle,
      description: pageDescription,
      keywords: keywords,
      thumbnail,
      alternates: {
        canonical: url,
      },
      // A reply has its own URL on this site, and Steem carries millions of
      // them — the 2017-era bot comments alone are a crawl queue of their own.
      // Google was crawling them one by one and rejecting each as
      // "Crawled - currently not indexed", which spends the crawl budget that
      // real posts need. Keep the links followable, keep the page out of the
      // index.
      ...(isReply
        ? {
            robots: {
              index: false,
              follow: true,
              // The root layout sets a Googlebot block; `robots` replaces it
              // wholesale for this page, so state the Googlebot rule here too
              // instead of relying on inheritance that no longer applies.
              googleBot: { index: false, follow: true },
            },
          }
        : {}),
      openGraph: {
        title: pageTitle,
        description: pageDescription,
        url: url,
        images: [thumbnail || DEFAULT_IMAGE],
      },
      twitter: {
        card: "summary_large_image",
        title: pageTitle,
        description: pageDescription,
        images: [thumbnail || DEFAULT_IMAGE],
      },
    };
  },
  communityAsync: async (
    category: string,
    tag: string,
    parent: ResolvingMetadata,
  ) => {
    category = category?.toLowerCase();
    tag = tag?.toLowerCase();
    const community = `hive-${tag}`;

    const [parentData, result] = await Promise.all([
      parent,
      sdsApi.getCommunity(community).catch(() => undefined),
    ]);

    const previousImages = parentData?.openGraph?.images || [];
    const { title, about } = result ?? {};
    const pageTitle = title
      ? `${title} - ${category} in the ${community} Community`
      : `${community} Community ${category} List`;
    const pageDescription = clampDescription(about || DEFAULT_DESCRIPTION);
    // Public URL is `/{category}/hive-{tag}` (see next.config rewrites) — this
    // must match the URL users see, otherwise Google canonicalises every
    // community feed to the homepage.
    const url = `${BASE_URL}/${category}/hive-${tag}`;
    const image = result?.account
      ? getResizedAvatar(result.account, "medium")
      : DEFAULT_IMAGE;

    const keywords = [
      `${community} community discussions`,
      `${community} ${category} content`,
      `${title} - ${community} on SteemPro`,
      `latest ${category} from ${community}`,
      `top ${category} topics in ${community}`,
      `#${community} news and updates`,
      `#${category} posts on SteemPro`,
      `${category} conversations at ${community}`,
      `${community} ${category} insights`,
      `${community} trending ${category}`,
    ];
    return {
      title: pageTitle,
      description: pageDescription,
      keywords: keywords,
      alternates: {
        canonical: url,
      },
      images: result?.account
        ? [getResizedAvatar(result.account, "medium"), ...previousImages]
        : previousImages,
      openGraph: {
        title: pageTitle,
        description: pageDescription,
        url: url,
        images: [image],
      },
      twitter: {
        card: "summary_large_image",
        title: pageTitle,
        description: pageDescription,
        images: [image],
      },
    };
  },

  communitySync: (category: string, community: Community) => {
    category = category?.toLowerCase();
    const { title, about } = community ?? {};
    const pageTitle = title
      ? `${title} - ${category} in the ${community} Community`
      : `${community} Community ${category} List`;
    const pageDescription = clampDescription(about || DEFAULT_DESCRIPTION);

    const keywords = [
      `${community} community discussions`,
      `${community} ${category} content`,
      `${title} - ${community} on SteemPro`,
      `latest ${category} from ${community}`,
      `top ${category} topics in ${community}`,
      `#${community} news and updates`,
      `#${category} posts on SteemPro`,
      `${category} conversations at ${community}`,
      `${community} ${category} insights`,
      `${community} trending ${category}`,
    ];
    return {
      title: pageTitle,
      description: pageDescription,
      keywords: keywords,
    };
  },
  proposals: () => {
    const pageTitle =
      "SteemPro Proposals - Fund and Support Community Projects";
    const pageDescription =
      "Explore and support community-driven projects on SteemPro. Vote for proposals that enhance the Steem ecosystem and help shape the future of decentralized social media.";
    const url = "https://www.steempro.com/proposals";

    return {
      title: pageTitle,
      description: pageDescription,
      alternates: {
        canonical: url,
      },
      openGraph: {
        title: pageTitle,
        description: pageDescription,
        url: url,
        images: [DEFAULT_IMAGE],
      },
      twitter: {
        card: "summary_large_image",
        title: pageTitle,
        description: pageDescription,
        images: [DEFAULT_IMAGE],
      },
    };
  },
  explorer: () => {
    const pageTitle = "Steem Blockchain Explorer — Live Data & Charts";
    const pageDescription = clampDescription(
      "Explore the Steem blockchain in real-time: live blocks and transactions, network activity charts, active authors, top witnesses, largest accounts, communities and complete chain statistics.",
    );
    const url = `${BASE_URL}/explorer`;

    return {
      title: pageTitle,
      description: pageDescription,
      keywords: [
        "steem explorer",
        "blockchain explorer",
        "steem blocks",
        "steem transactions",
        "steem account lookup",
        "real-time blockchain data",
        "steem stats",
        "steem blockchain charts",
        "steem witnesses",
        "steem active authors",
      ],
      alternates: {
        canonical: url,
      },
      openGraph: {
        title: pageTitle,
        description: pageDescription,
        url: url,
        images: [DEFAULT_IMAGE],
      },
      twitter: {
        card: "summary_large_image",
        title: pageTitle,
        description: pageDescription,
        images: [DEFAULT_IMAGE],
      },
    };
  },
  shorts: () => {
    const pageTitle = "Steem Shorts - Explore Short Videos on Steem";
    const pageDescription =
      "Watch and share trending short videos on the Steem blockchain. Experience decentralized entertainment with SteemPro Shorts.";
    const url = "https://www.steempro.com/shorts";

    return {
      title: pageTitle,
      description: pageDescription,
      keywords: [
        "Steem Shorts",
        "Video clips",
        "blockchain videos",
        "SteemPro video platform",
        "decentralized entertainment",
        "Steem content creators",
        "Web3 shorts",
      ],
      alternates: {
        canonical: url,
      },
      openGraph: {
        title: pageTitle,
        description: pageDescription,
        url: url,
        images: [DEFAULT_IMAGE],
      },
      twitter: {
        card: "summary_large_image",
        title: pageTitle,
        description: pageDescription,
        images: [DEFAULT_IMAGE],
      },
    };
  },
  shortsSubmit: () => {
    const pageTitle = "Shorts Studio - Create and Publish Video Clips";
    const pageDescription =
      "Create, edit, and publish your video clips on the Steem blockchain. Turn your videos into decentralized content with the SteemPro Shorts Studio.";
    const url = `${BASE_URL}/shorts/submit`;

    return {
      title: pageTitle,
      description: pageDescription,
      robots: {
        index: false,
        follow: true,
      },
      keywords: [
        "Create Steem Shorts",
        "Shorts Studio",
        "video upload Steem",
        "publish video clips",
        "SteemPro creator tools",
        "blockchain video studio",
      ],
      alternates: {
        canonical: url,
      },
      openGraph: {
        title: pageTitle,
        description: pageDescription,
        url: url,
        images: [DEFAULT_IMAGE],
      },
      twitter: {
        card: "summary_large_image",
        title: pageTitle,
        description: pageDescription,
        images: [DEFAULT_IMAGE],
      },
    };
  },

  proposalAsync: async (id: string) => {
    // `Number("abc")` is NaN, and `JSON.stringify(NaN)` is `null` — the RPC would
    // send `[[null]]` to the node. Answer with generic metadata instead.
    const numericId = Number(id);
    if (!Number.isInteger(numericId) || numericId <= 0) {
      return {
        title: `Proposal #${id}`,
        description: DEFAULT_DESCRIPTION,
        thumbnail: "",
      };
    }
    try {
      const proposal = await sdsApi.getProposal(numericId);
      if (proposal) {
        // Optimization: Use subject from proposal if possible,
        // fallback to fetching post for full details and thumbnail
        const pageTitle = proposal.subject;
        const pageDescription = pageTitle + ` proposal by @${proposal.creator}`;
        const url = `https://www.steempro.com/proposals/${id}`;
        const image = getResizedAvatar(proposal.creator, "medium");

        // Return immediately if we can, or fetch post in background/parallel if thumbnail is needed
        // For now, let's keep it simple but avoid unnecessary chaining if we have enough info
        return {
          title: pageTitle,
          description: pageDescription,
          // Use creator avatar as fallback thumbnail to avoid another roundtrip
          thumbnail: image,
          openGraph: {
            title: pageTitle,
            description: pageDescription,
            url: url,
            images: [image],
          },
          twitter: {
            card: "summary_large_image",
            title: pageTitle,
            description: pageDescription,
            images: [image],
          },
        };
      }
      return {
        title: `Proposal #${id}`,
        description: DEFAULT_DESCRIPTION,
        thumbnail: "",
      };
    } catch (error) {
      return {
        title: `Proposal #${id}`,
        description: DEFAULT_DESCRIPTION,
        thumbnail: "",
      };
    }
  },

  schedules: () => {
    const pageTitle = "Scheduled posts";
    const pageDescription =
      "Manage your scheduled posts easily with SteemPro. View, edit, and delete scheduled posts in one place. Stay organized and keep your content strategy on track.";
    const url = "https://www.steempro.com/schedules";

    return {
      title: pageTitle,
      description: pageDescription,
      // Private, per-user workspace — also blocked in robots.txt, but a meta
      // robots noindex is the belt-and-braces guarantee.
      robots: { index: false, follow: true },
      keywords: "SteemPro, schedule posts, scheduling",
      alternates: {
        canonical: url,
      },
      openGraph: {
        title: pageTitle,
        description: pageDescription,
        url: url,
        images: [DEFAULT_IMAGE],
      },
      twitter: {
        card: "summary_large_image",
        title: pageTitle,
        description: pageDescription,
        images: [DEFAULT_IMAGE],
      },
    };
  },
  dashboard: () => {
    const pageTitle = "Stats Dashboard - Track Your Steem Progress";
    const pageDescription =
      "Your personal Steem stats: posting activity, rewards and engagement over time, plus admin dashboards for the communities you moderate.";
    const url = "https://www.steempro.com/dashboard";

    return {
      title: pageTitle,
      description: pageDescription,
      // Per-user stats workspace — never indexable.
      robots: { index: false, follow: true },
      alternates: {
        canonical: url,
      },
      openGraph: {
        title: pageTitle,
        description: pageDescription,
        url: url,
        images: [DEFAULT_IMAGE],
      },
      twitter: {
        card: "summary_large_image",
        title: pageTitle,
        description: pageDescription,
        images: [DEFAULT_IMAGE],
      },
    };
  },
  settings: () => {
    const pageTitle = `Settings - Customize Your SteemPro Experience`;
    const pageDescription = `Explore the settings page on SteemPro to personalize and optimize your experience on the Steem blockchain. Customize your preferences, security settings, notifications, and more to tailor SteemPro to your needs and preferences.`;
    const url = "https://www.steempro.com/settings";

    return {
      title: pageTitle,
      description: pageDescription,
      // Private, per-user settings — never indexable.
      robots: { index: false, follow: true },
      alternates: {
        canonical: url,
      },
      openGraph: {
        title: pageTitle,
        description: pageDescription,
        url: url,
        images: [DEFAULT_IMAGE],
      },
      twitter: {
        card: "summary_large_image",
        title: pageTitle,
        description: pageDescription,
        images: [DEFAULT_IMAGE],
      },
    };
  },
  submit: () => {
    const pageTitle = `Create and Submit - Share Your Ideas with the World!`;
    const pageDescription = `Submit your posts, articles, and content to SteemPro and reach a global audience. Join our community and share your ideas, stories, and insights with the world. Start contributing today!`;
    const url = "https://www.steempro.com/submit";

    const keywords = [
      "submit posts to SteemPro",
      "share ideas with global audience",
      "SteemPro community",
      "submit articles to SteemPro",
      "reach global audience",
      "SteemPro contributions",
      "SteemPro content submission",
      "share stories on SteemPro",
      "SteemPro ideas",
      "SteemPro platform",
    ];
    return {
      title: pageTitle,
      description: pageDescription,
      keywords,
      // Posting page — auth required, and robots.ts Disallows /submit.
      // Belt-and-braces noindex so the meta agrees with robots.txt and with
      // the sitemap (STATIC_PAGES omits /submit). Without this the three
      // layers contradicted each other: meta said "index", robots.txt said
      // "don't crawl", sitemap said "please index".
      robots: { index: false, follow: true },
      alternates: {
        canonical: url,
      },
      openGraph: {
        title: pageTitle,
        description: pageDescription,
        url: url,
        images: [DEFAULT_IMAGE],
      },
      twitter: {
        card: "summary_large_image",
        title: pageTitle,
        description: pageDescription,
        images: [DEFAULT_IMAGE],
      },
    };
  },
  tools: () => {
    const pageTitle = `SteemPro Tools - Enhancing Your Steem Experience`;
    const pageDescription = `Discover a suite of powerful tools tailored for Steem users, designed to streamline your interactions, boost efficiency, and elevate your Steem experience to new heights.`;
    const url = "https://www.steempro.com/tools";

    const keywords = [
      "SteemPro tools",
      "Steem tools",
      "enhancing Steem experience",
      "Steem user tools",
      "boost Steem efficiency",
      "streamline Steem interactions",
      "powerful Steem tools",
      "Steem productivity",
      "Steem utilities",
      "SteemPro platform",
    ];

    return {
      title: pageTitle,
      description: pageDescription,
      keywords,
      alternates: {
        canonical: url,
      },
      openGraph: {
        title: pageTitle,
        description: pageDescription,
        url: url,
        images: [DEFAULT_IMAGE],
      },
      twitter: {
        card: "summary_large_image",
        title: pageTitle,
        description: pageDescription,
        images: [DEFAULT_IMAGE],
      },
    };
  },
  tool: (slug: string) => {
    const entry = TOOL_PAGES[slug];
    const pageTitle = entry
      ? `${entry.title} - SteemPro Tools`
      : "SteemPro Tools";
    const pageDescription =
      entry?.description ||
      "Discover a suite of powerful tools tailored for Steem users.";
    const url = `${BASE_URL}/tools/${slug}`;

    return {
      title: pageTitle,
      description: pageDescription,
      alternates: { canonical: url },
      openGraph: {
        title: pageTitle,
        description: pageDescription,
        url,
        images: [DEFAULT_IMAGE],
      },
      twitter: {
        card: "summary_large_image",
        title: pageTitle,
        description: pageDescription,
        images: [DEFAULT_IMAGE],
      },
    };
  },
  witnesses: () => {
    const pageTitle = `Steem Blockchain Witnesses: Trusted Block Producers`;
    const pageDescription = `Discover the trusted witnesses (block producers) contributing to the security and governance of the Steem blockchain. Learn about their role and contributions.`;
    const url = "https://www.steempro.com/witnesses";

    const keywords = [
      "Steem blockchain witnesses",
      "trusted block producers",
      "Steem block producers",
      "blockchain security",
      "blockchain governance",
      "Steem blockchain",
      "witness role",
      "witness contributions",
      "Steem network",
      "block producer responsibilities",
    ];

    return {
      title: pageTitle,
      description: pageDescription,
      keywords,
      alternates: {
        canonical: url,
      },
      openGraph: {
        title: pageTitle,
        description: pageDescription,
        url: url,
        images: [DEFAULT_IMAGE],
      },
      twitter: {
        card: "summary_large_image",
        title: pageTitle,
        description: pageDescription,
        images: [DEFAULT_IMAGE],
      },
    };
  },
  games: () => {
    const pageTitle = "Mini Games by SteemPro - Play and Earn on Steem";
    const pageDescription =
      "Explore a collection of mini games by SteemPro. Play, compete, and earn rewards on the Steem blockchain. Experience decentralized gaming with proof of skill.";
    const url = "https://www.steempro.com/games";

    return {
      title: pageTitle,
      description: pageDescription,
      keywords: [
        "SteemPro mini games",
        "blockchain games",
        "play to earn Steem",
        "decentralized gaming",
        "Steem Heights",
        "skill-based games",
        "crypto rewards gaming",
      ],
      alternates: {
        canonical: url,
      },
      openGraph: {
        title: pageTitle,
        description: pageDescription,
        url: url,
        images: [DEFAULT_IMAGE],
      },
      twitter: {
        card: "summary_large_image",
        title: pageTitle,
        description: pageDescription,
        images: [DEFAULT_IMAGE],
      },
    };
  },
  steemHeights: () => {
    const pageTitle =
      "Steem Heights - The Ultimate Scaling Challenge by SteemPro";
    const pageDescription =
      "Test your focus and precision in Steem Heights. Scale the skyline, reach new altitudes, and secure your place on the blockchain leaderboard. Win Steem rewards!";
    const url = "https://www.steempro.com/games/steem-heights";

    return {
      title: pageTitle,
      description: pageDescription,
      keywords: [
        "Steem Heights game",
        "scaling challenge",
        "precision game",
        "Steem rewards game",
        "blockchain leaderboard",
        "SteemPro gaming",
        "stacking blocks game",
      ],
      alternates: {
        canonical: url,
      },
      openGraph: {
        title: pageTitle,
        description: pageDescription,
        url: url,
        images: [DEFAULT_IMAGE],
      },
      twitter: {
        card: "summary_large_image",
        title: pageTitle,
        description: pageDescription,
        images: [DEFAULT_IMAGE],
      },
    };
  },
  about: () => {
    const pageTitle = `About SteemPro - Empowering Your Steem Experience`;
    const pageDescription = clampDescription(
      `Learn more about SteemPro, the leading platform dedicated to providing valuable insights, resources, and community engagement opportunities for Steem enthusiasts. Discover our mission, vision, and commitment to empowering your journey on the Steem blockchain.`,
    );
    const url = "https://www.steempro.com/about";

    return {
      title: pageTitle,
      description: pageDescription,
      keywords: [
        "SteemPro platform",
        "Steem blockchain insights",
        "SteemPro community",
        "Steem resources",
        "SteemPro mission",
        "SteemPro vision",
        "empower Steem experience",
        "Steem blockchain platform",
        "SteemPro engagement",
        "Steem enthusiasts",
      ].join(", "),
      alternates: {
        canonical: url,
      },
      openGraph: {
        title: pageTitle,
        description: pageDescription,
        url: url,
        images: [DEFAULT_IMAGE],
      },
      twitter: {
        card: "summary_large_image",
        title: pageTitle,
        description: pageDescription,
        images: [DEFAULT_IMAGE],
      },
    };
  },
  privacyPolicy: () => {
    const pageTitle = "Privacy Policy - SteemPro";
    const pageDescription =
      "Learn how SteemPro protects your data, manages your security keys, and maintains your privacy on the Steem blockchain. Your security and privacy are our top priorities.";
    const url = "https://www.steempro.com/privacy-policy";

    return {
      title: "Privacy Policy",
      description: pageDescription,
      keywords:
        "privacy policy SteemPro, privacy and policy, key management, security",
      alternates: {
        canonical: url,
      },
      openGraph: {
        title: pageTitle,
        description: pageDescription,
        url: url,
        images: [DEFAULT_IMAGE],
      },
      twitter: {
        card: "summary_large_image",
        title: pageTitle,
        description: pageDescription,
        images: [DEFAULT_IMAGE],
      },
    };
  },
  privacyPolicySteemAuth: () => {
    const pageTitle = "SteemAuth Privacy Policy - SteemPro";
    const pageDescription =
      "SteemAuth collects nothing about you: no personal data, no ads, no analytics and no tracking. Your key stays on your phone, and you can delete your account data from Settings at any time.";
    const url = "https://www.steempro.com/privacy-policy-steemauth";

    return {
      title: "SteemAuth Privacy Policy",
      description: pageDescription,
      keywords:
        "SteemAuth privacy policy, passwordless login privacy, no tracking, no analytics, no ads, delete account data, SteemPro",
      alternates: {
        canonical: url,
      },
      openGraph: {
        title: pageTitle,
        description: pageDescription,
        url: url,
        images: [DEFAULT_IMAGE],
      },
      twitter: {
        card: "summary_large_image",
        title: pageTitle,
        description: pageDescription,
        images: [DEFAULT_IMAGE],
      },
    };
  },
};

interface MetadataOptions {
  title: string;
  description: string;
  keywords?: string[];
  image?: string;
  url?: string;
}

export const updateMetadata = (options: MetadataOptions): void => {
  const { title, description, keywords, image, url } = options;

  // Update document title
  document.title = title;

  // Update meta description
  updateMetaTag("name", "description", description);

  // Update keywords
  if (keywords) {
    updateMetaTag("name", "keywords", keywords.join(", "));
  }

  // Update Open Graph tags
  updateMetaTag("property", "og:title", title);
  updateMetaTag("property", "og:description", description);
  updateMetaTag("property", "og:url", url || window.location.href);
  if (image) {
    updateMetaTag("property", "og:image", image);
  }

  // Update Twitter Card tags
  updateMetaTag("name", "twitter:title", title);
  updateMetaTag("name", "twitter:description", description);
  if (image) {
    updateMetaTag("name", "twitter:image", image);
  }
};

// Helper function to update or create meta tags
const updateMetaTag = (
  attribute: string,
  value: string,
  content: string,
): void => {
  if (!content) return;

  let metaTag = document.querySelector(`meta[${attribute}="${value}"]`);
  if (!metaTag) {
    metaTag = document.createElement("meta");
    metaTag.setAttribute(attribute, value);
    document.head.appendChild(metaTag);
  }
  metaTag.setAttribute("content", content);
};
