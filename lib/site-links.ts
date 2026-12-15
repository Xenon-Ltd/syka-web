// Every destination on the site, in one place.
//
// ROUTES: pages on this site. Change a path here and every link follows.
// LINKS:  destinations that can be missing or switched off (sign-up, store
//         badges, sales, docs, company pages). Each one says what visitors see
//         while it is off.
//
// To edit a LINKS entry:
//   - Set a URL:     href: env(process.env.NEXT_PUBLIC_…) ?? "https://…"
//                    The env var still wins when it is set (for example in production).
//   - Switch it off: enabled: false   (keeps the URL for later)
//   - Choose what "off" looks like: whenOff "disable" (greyed button) or "hide" (not shown).
//     Menus and the footer always leave out links that are not live.
// Run `npm run links` to see the state of every link with your local env.
//
// This file must import nothing: scripts/list-links.mjs loads it directly.

export type LinkState = "live" | "disabled" | "hidden";

export type SiteLink = {
  href?: string;
  /** What a button shows while the link is off: a disabled button, or nothing. */
  whenOff: "disable" | "hide";
  /** false switches the link off even when it has an href. */
  enabled?: boolean;
  /** Why the link is off, or where its URL comes from. */
  note?: string;
};

/** NEXT_PUBLIC_* values are fixed at build time; a blank value counts as unset. */
const env = (value: string | undefined) => value?.trim() || undefined;

export const SUPPORT_EMAIL = "support@sykabank.com";

export type Side = "personal" | "business";

const sideRoot = (side: Side) => (side === "personal" ? "/personal" : "/business");

export const ROUTES = {
  home: "/",
  personal: "/personal",
  business: "/business",
  merchant: "/merchant",
  merchantRegistration: "/merchant/registration",
  merchantRecover: "/merchant/recover",
  merchantDownload: "/merchant/download",
  merchantApplications: "/merchant/application",
  merchantApplication: (token: string) =>
    `/merchant/application/${encodeURIComponent(token)}`,
  about: "/about",
  careers: "/careers",
  coverage: "/coverage",
  support: "/support",
  /** The Contact Support form on the support hub. */
  contactSupport: "/support#contact-support",
  supportCategory: (category: string) => `/support/${category}`,
  supportArticle: (category: string, article: string) =>
    `/support/${category}/${article}`,
  terms: "/terms-and-conditions",
  privacy: "/privacy-policy",
  cookies: "/cookies",
  dataSecurity: "/data-security",
  product: (slug: string, side: Side = "personal") =>
    `${sideRoot(side)}?product=${slug}`,
  developer: (slug: string, side: Side = "personal") =>
    `${sideRoot(side)}?developer=${slug}`,
  mailto: (email: string) => `mailto:${email}`,
} as const;

export const LINKS = {
  // Sign-up and sales
  personalSignup: {
    href: env(
      process.env.NEXT_PUBLIC_SYKA_PERSONAL_SIGNUP_URL ??
        process.env.NEXT_PUBLIC_SYKA_SIGNUP_URL,
    ),
    whenOff: "disable",
    note: "Comes from the personal web app, which is not hosted yet.",
  },
  businessSignup: {
    href: env(process.env.NEXT_PUBLIC_SYKA_BUSINESS_SIGNUP_URL),
    whenOff: "disable",
    note: "Comes from the business web app, which is not hosted yet.",
  },
  // Only the Merchant side leads to the merchant application.
  merchantApply: { href: ROUTES.merchantRegistration, whenOff: "disable" },
  sales: {
    href:
      env(process.env.NEXT_PUBLIC_SYKA_SALES_URL) ??
      "https://calendly.com/syka_hq",
    whenOff: "disable",
    note: "Calendly booking page.",
  },

  // Apps and docs
  googlePlay: {
    href: env(process.env.NEXT_PUBLIC_SYKA_GOOGLE_PLAY_URL),
    whenOff: "disable",
  },
  appStore: {
    href: env(process.env.NEXT_PUBLIC_SYKA_APP_STORE_URL),
    whenOff: "disable",
  },
  apiDocs: {
    href: env(process.env.NEXT_PUBLIC_SYKA_DOCS_URL),
    whenOff: "disable",
    note: "The SDK is not ready yet.",
  },
  merchantAppWindows: {
    href: env(process.env.NEXT_PUBLIC_SYKA_MERCHANT_APP_WINDOWS_URL),
    whenOff: "disable",
  },
  merchantAppMacos: {
    href: env(process.env.NEXT_PUBLIC_SYKA_MERCHANT_APP_MACOS_URL),
    whenOff: "disable",
  },
  merchantAppLinux: {
    href: env(process.env.NEXT_PUBLIC_SYKA_MERCHANT_APP_LINUX_URL),
    whenOff: "disable",
  },

  // Company menu and footer
  about: {
    href: env(process.env.NEXT_PUBLIC_SYKA_ABOUT_URL) ?? ROUTES.about,
    whenOff: "hide",
  },
  coverage: { href: ROUTES.coverage, whenOff: "hide" },
  blog: { href: env(process.env.NEXT_PUBLIC_SYKA_BLOG_URL), whenOff: "hide" },
  press: { href: env(process.env.NEXT_PUBLIC_SYKA_PRESS_URL), whenOff: "hide" },
  careers: {
    href: env(process.env.NEXT_PUBLIC_SYKA_CAREERS_URL) ?? ROUTES.careers,
    whenOff: "hide",
  },
  community: {
    href: env(process.env.NEXT_PUBLIC_SYKA_COMMUNITY_URL),
    whenOff: "hide",
  },

  // Legal
  terms: {
    href: env(process.env.NEXT_PUBLIC_SYKA_TERMS_URL) ?? ROUTES.terms,
    whenOff: "hide",
  },
  privacy: {
    href: env(process.env.NEXT_PUBLIC_SYKA_PRIVACY_URL) ?? ROUTES.privacy,
    whenOff: "hide",
  },
  cookies: {
    href: env(process.env.NEXT_PUBLIC_SYKA_COOKIE_URL) ?? ROUTES.cookies,
    whenOff: "hide",
  },
} satisfies Record<string, SiteLink>;

export type LinkKey = keyof typeof LINKS;

export function linkState(link: SiteLink): LinkState {
  if (link.href && link.enabled !== false) return "live";
  return link.whenOff === "hide" ? "hidden" : "disabled";
}

/** The href to render, or undefined while the link is off. */
export function liveHref(link: SiteLink): string | undefined {
  return linkState(link) === "live" ? link.href : undefined;
}

/** Keeps the items whose link is live and gives each its href. Menus and the footer use it. */
export function liveItems<T extends { link: SiteLink }>(
  items: T[],
): (Omit<T, "link"> & { href: string })[] {
  return items.flatMap(({ link, ...rest }) => {
    const href = liveHref(link);
    return href ? [{ ...rest, href }] : [];
  });
}
