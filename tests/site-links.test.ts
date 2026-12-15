import { readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { LINKS, liveHref, liveItems, linkState, ROUTES, type SiteLink } from "@/lib/site-links";

describe("linkState", () => {
  it("is live when the link has an href and is not switched off", () => {
    expect(linkState({ href: "/a", whenOff: "disable" })).toBe("live");
  });

  it("follows whenOff when the href is missing", () => {
    expect(linkState({ whenOff: "disable" })).toBe("disabled");
    expect(linkState({ whenOff: "hide" })).toBe("hidden");
  });

  it("switches off a link that has an href when enabled is false", () => {
    expect(linkState({ href: "/a", whenOff: "hide", enabled: false })).toBe("hidden");
    expect(liveHref({ href: "/a", whenOff: "disable", enabled: false })).toBeUndefined();
  });
});

describe("liveItems", () => {
  it("keeps only live items and gives each its href", () => {
    const items: { label: string; link: SiteLink }[] = [
      { label: "On", link: { href: "/on", whenOff: "hide" } },
      { label: "Missing", link: { whenOff: "hide" } },
      { label: "Paused", link: { href: "/paused", whenOff: "disable", enabled: false } },
    ];
    expect(liveItems(items)).toEqual([{ label: "On", href: "/on" }]);
  });
});

describe("ROUTES", () => {
  it("builds product and developer paths for each side", () => {
    expect(ROUTES.product("payments")).toBe("/personal?product=payments");
    expect(ROUTES.product("payments", "business")).toBe("/business?product=payments");
    expect(ROUTES.developer("api-documentation", "business")).toBe("/business?developer=api-documentation");
  });

  it("sends only the merchant apply link to the merchant application", () => {
    expect(LINKS.merchantApply.href).toBe(ROUTES.merchantRegistration);
    expect(LINKS.businessSignup.href).not.toBe(ROUTES.merchantRegistration);
    expect(LINKS.personalSignup.href).not.toBe(ROUTES.merchantRegistration);
  });

  it("encodes merchant application tokens", () => {
    expect(ROUTES.merchantApplication("a/b")).toBe("/merchant/application/a%2Fb");
    expect(ROUTES.merchantApplication("x").startsWith(ROUTES.merchantApplications)).toBe(true);
  });
});

describe("LINKS", () => {
  it("only holds https, mailto, site or in-page destinations", () => {
    for (const [key, link] of Object.entries(LINKS) as [string, SiteLink][]) {
      if (!link.href) continue;
      expect(link.href, key).toMatch(/^(https:\/\/|mailto:|\/|#)/);
    }
  });

  it("uses every entry somewhere on the site", () => {
    const root = path.join(__dirname, "..");
    const sources: string[] = [];
    const walk = (dir: string) => {
      for (const name of readdirSync(dir)) {
        const full = path.join(dir, name);
        if (statSync(full).isDirectory()) walk(full);
        else if (/\.(ts|tsx)$/.test(name) && !full.endsWith(path.join("lib", "site-links.ts"))) sources.push(readFileSync(full, "utf8"));
      }
    };
    for (const dir of ["app", "components", "lib"]) walk(path.join(root, dir));
    const code = sources.join("\n");

    const unused = Object.keys(LINKS).filter((key) => !code.includes(`LINKS.${key}`));
    expect(unused).toEqual([]);
  });
});
