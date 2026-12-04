import type { MetadataRoute } from "next";
import { ROUTES } from "@/lib/site-links";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: ROUTES.merchantRegistration,
    },
    sitemap: "https://www.sykabank.com/sitemap.xml",
  };
}
