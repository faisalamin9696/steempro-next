/**
 * Get the name and icon of the interface (app) from the json_metadata 'app' field.
 * @param appStr The 'app' string from json_metadata (e.g., 'steempro/0.2')
 * @returns An object containing the application name, its icon URL and a
 * fallback icon URL to use when the site's own favicon cannot be decoded.
 */

/**
 * First try the site's own `/favicon.ico` so the request never depends on a
 * third party. `favicon.im` is only the fallback: it follows the site's
 * published <link rel="icon"> and answers for domains that do not expose
 * `/favicon.ico` at all.
 */
const appAssets = (domain: string) => ({
  icon: `https://${domain}/favicon.ico`,
  fallbackIcon: `https://favicon.im/${domain}`,
});

export function getAppDetails(appStr: string | undefined): {
  name: string;
  icon: string;
  fallbackIcon?: string;
  website: string;
} {
  if (!appStr || typeof appStr !== "string") {
    return { name: "Steem", icon: "/globe.svg", website: "" };
  }

  // Extract the app name before any '/' (e.g., 'steempro/0.2' -> 'steempro')
  const app = appStr.split("/")[0].toLowerCase().trim();

  const apps: Record<
    string,
    { name: string; icon: string; fallbackIcon?: string; website: string }
  > = {
    steempro: {
      name: "SteemPro",
      icon: "/favicon.ico",
      website: "https://www.steempro.com",
    },
    // The web editor signs posts with this app id, so without an alias the
    // busiest app on the site fell through to the generic globe.
    "steempro-editor": {
      name: "SteemPro",
      icon: "/favicon.ico",
      website: "https://www.steempro.com",
    },
    steemit: {
      name: "Steemit",
      ...appAssets("steemit.com"),
      website: "https://steemit.com",
    },
    upvu: {
      name: "UPVU",
      ...appAssets("upvu.org"),
      website: "https://upvu.org",
    },
    steemx: {
      name: "SteemX",
      ...appAssets("steemx.org"),
      website: "https://steemx.org",
    },
    steempress: {
      name: "SteemPress",
      ...appAssets("steempress.io"),
      website: "https://steempress.io",
    },
    ecblog: {
      name: "ECBlog",
      ...appAssets("blog.etain.club"),
      website: "https://blog.etain.club",
    },
    "steem-mobile": {
      name: "SteemMobile",
      icon: "/steemmobile.png",
      website:
        "https://play.google.com/store/apps/details?id=com.steempro.mobile",
    },
    steemhunt: {
      name: "SteemHunt",
      ...appAssets("steemhunt.com"),
      website: "https://steemhunt.com",
    },
    wherein: {
      name: "Wherein",
      ...appAssets("wherein.io"),
      website: "https://wherein.io",
    },
    steemitkorea: {
      name: "Steemit Korea",
      ...appAssets("steemitkorea.com"),
      website: "https://steemitkorea.com",
    },
    "h4lab-wallet": {
      name: "H4LAB Wallet",
      ...appAssets("h4lab.com"),
      website: "https://h4lab.com",
    },
    naheal: {
      name: "Naheal",
      ...appAssets("naheal.org"),
      website: "https://naheal.org",
    },

    ppebak: {
      name: "Polypunch",
      ...appAssets("ppebak.com"),
      website: "https://ppebak.com",
    },

    punchpol: {
      name: "PunchPol",
      ...appAssets("punchpol.com"),
      website: "https://punchpol.com",
    },
    tagai: {
      name: "TagAI",
      ...appAssets("tagai.fun"),
      website: "https://tagai.fun",
    },
    speem: {
      name: "Speem",
      ...appAssets("speem.watch"),
      website: "https://speem.watch",
    },
    "boylikegirl.club": {
      name: "BoyLikeGirl",
      ...appAssets("boylikegirl.club"),
      website: "https://boylikegirl.club",
    },
    //  "steemcn": {
    //   name: "SteemCN",
    //   ...appAssets("steemcn.blog"),
    //   website: "https://steemcn.blog",
    // },
  };

  if (apps[app]) {
    return apps[app];
  }

  const name = app.charAt(0).toUpperCase() + app.slice(1);

  // Some integrations put their bare domain in the app field (e.g.
  // "peakd.com/0.1"). Those need no manual entry — the domain is the source
  // of truth for both the link and the favicon.
  if (app.includes(".") && !app.includes(" ")) {
    return {
      name,
      ...appAssets(app),
      website: `https://${app}`,
    };
  }

  // Unknown app ids still get a name; the globe avoids showing an unrelated
  // domain's icon when there is no reliable mapping.
  return {
    name,
    icon: `/globe.svg`,
    website: "",
  };
}
