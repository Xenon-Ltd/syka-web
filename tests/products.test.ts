import { existsSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { VARIANT_CONTENT } from "@/components/business/variants";
import { parseProductSlug, PRODUCT_COMPONENTS, PRODUCT_ITEMS, PRODUCT_SLUGS } from "@/components/dropdown-pages/product-config";
import { remittanceFaq } from "@/components/dropdown-pages/remittance-faq";
import { productPageMetadata } from "@/lib/page-metadata";
import { ROUTES } from "@/lib/site-links";

describe("product pages", () => {
  it("gives every product a page, a menu entry and metadata", () => {
    for (const slug of PRODUCT_SLUGS) {
      expect(PRODUCT_COMPONENTS[slug]).toBeTypeOf("function");
      expect(PRODUCT_ITEMS.some((item) => item.slug === slug)).toBe(true);
      expect(productPageMetadata[slug]?.title).toBeTruthy();
    }
  });

  it("opens Remittance from its link", () => {
    expect(ROUTES.product("remittance", "personal")).toContain("product=remittance");
    expect(parseProductSlug("remittance")).toBe("remittance");
  });

  it("has a flag file for every remittance corridor", () => {
    for (const code of ["us", "gb", "ca", "eu", "gh", "ng", "ke", "ug", "tz", "rw", "et", "zm", "cd", "bw", "za"]) {
      expect(existsSync(`public/remittance/flags/${code}.svg`)).toBe(true);
    }
  });
});

describe("FAQ copy", () => {
  it("never shows placeholder or cut-off answers", () => {
    for (const { answer } of [...VARIANT_CONTENT.merchant.faq, ...VARIANT_CONTENT.business.faq, ...remittanceFaq]) {
      expect(answer).not.toMatch(/[[\]]/);
      if (answer) expect(answer).toMatch(/\.$/);
    }
  });
});
