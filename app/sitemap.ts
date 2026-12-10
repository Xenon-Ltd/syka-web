import type { MetadataRoute } from "next";
import { SUPPORT_SEARCH_INDEX, SUPPORT_CATEGORIES } from "@/lib/support-content";
import { developerCanonical, developerPageMetadata, productCanonical, productPageMetadata } from "@/lib/page-metadata";
import { ROUTES } from "@/lib/site-links";

export default function sitemap(): MetadataRoute.Sitemap {
  const baseUrl = "https://www.sykabank.com";
  const lastModified = new Date();

  return [
    { url: baseUrl, lastModified, changeFrequency: "monthly", priority: 1 },
    {
      url: `${baseUrl}${ROUTES.personal}`,
      lastModified,
      changeFrequency: "monthly",
      priority: 0.9,
    },
    {
      url: `${baseUrl}${ROUTES.business}`,
      lastModified,
      changeFrequency: "monthly",
      priority: 0.9,
    },
    {
      url: `${baseUrl}${ROUTES.merchant}`,
      lastModified,
      changeFrequency: "monthly",
      priority: 0.9,
    },
    ...[ROUTES.about, ROUTES.careers, ROUTES.coverage].map((path) => ({
      url: `${baseUrl}${path}`,
      lastModified,
      changeFrequency: "monthly" as const,
      priority: 0.7,
    })),
    ...[ROUTES.privacy, ROUTES.terms, ROUTES.cookies, ROUTES.dataSecurity].map((path) => ({
      url: `${baseUrl}${path}`,
      lastModified,
      changeFrequency: "yearly" as const,
      priority: 0.5,
    })),
    ...[...Object.keys(productPageMetadata).map(productCanonical), ...Object.keys(developerPageMetadata).map(developerCanonical)].map((path) => ({
      url: `${baseUrl}${path}`,
      lastModified,
      changeFrequency: "monthly" as const,
      priority: 0.8,
    })),
    ...[ROUTES.support, ...SUPPORT_CATEGORIES.map(({ slug }) => ROUTES.supportCategory(slug)), ...SUPPORT_SEARCH_INDEX.map(({ href }) => href)].map((path) => ({
      url: `${baseUrl}${path}`,
      lastModified,
      changeFrequency: "monthly" as const,
      priority: path === ROUTES.support ? 0.7 : 0.4,
    })),
  ];
}
