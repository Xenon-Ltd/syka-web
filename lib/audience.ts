import { ROUTES } from "@/lib/site-links";

export type Audience = "personal" | "business" | "merchant";

export const AUDIENCES: readonly Audience[] = ["personal", "business", "merchant"];

export function isAudience(value: unknown): value is Audience {
  return typeof value === "string" && (AUDIENCES as readonly string[]).includes(value);
}

const isUnder = (pathname: string, root: string) => pathname === root || pathname.startsWith(`${root}/`);

// Only the three landing pages and their sub-pages decide the audience. Every
// other page serves all audiences, so it keeps the side the visitor last chose.
export function routeAudience(pathname: string): Audience | null {
  if (pathname === ROUTES.home) return "personal";
  if (isUnder(pathname, ROUTES.business)) return "business";
  if (isUnder(pathname, ROUTES.merchant)) return "merchant";
  return null;
}

export function resolveAudience(pathname: string, stored: Audience | null): Audience {
  return routeAudience(pathname) ?? stored ?? "personal";
}
