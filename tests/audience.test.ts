import { describe, expect, it } from "vitest";
import { isHomePath, resolveAudience, routeAudience } from "@/lib/audience";

describe("routeAudience", () => {
  it("fixes the audience on the three side landing pages", () => {
    expect(routeAudience("/personal")).toBe("personal");
    expect(routeAudience("/business")).toBe("business");
    expect(routeAudience("/merchant")).toBe("merchant");
  });

  it("leaves Home open, so it keeps the last chosen side", () => {
    expect(routeAudience("/")).toBeNull();
    expect(isHomePath("/")).toBe(true);
    expect(isHomePath("/personal")).toBe(false);
  });

  it("fixes the merchant audience on the merchant flow pages", () => {
    expect(routeAudience("/merchant/registration")).toBe("merchant");
    expect(routeAudience("/merchant/application/abc")).toBe("merchant");
  });

  it("does not treat paths that only start with merchant as merchant", () => {
    expect(routeAudience("/merchants")).toBeNull();
  });

  it("leaves pages for both audiences open", () => {
    for (const path of ["/about", "/careers", "/coverage", "/privacy-policy", "/terms-and-conditions", "/cookies", "/data-security", "/support", "/support/getting-started"]) {
      expect(routeAudience(path)).toBeNull();
    }
  });

  it("does not treat paths that only start with business as business", () => {
    expect(routeAudience("/businesses")).toBeNull();
  });
});

describe("resolveAudience", () => {
  it("keeps the last chosen side on pages for both audiences", () => {
    expect(resolveAudience("/about", "business")).toBe("business");
    expect(resolveAudience("/privacy-policy", "personal")).toBe("personal");
    expect(resolveAudience("/support", "business")).toBe("business");
  });

  it("uses the landing page side over the stored side", () => {
    expect(resolveAudience("/personal", "business")).toBe("personal");
    expect(resolveAudience("/business", "personal")).toBe("business");
    expect(resolveAudience("/merchant", "personal")).toBe("merchant");
  });

  it("keeps a stored merchant side on pages for all audiences", () => {
    expect(resolveAudience("/about", "merchant")).toBe("merchant");
  });

  it("defaults to personal when nothing is stored", () => {
    expect(resolveAudience("/coverage", null)).toBe("personal");
  });
});
