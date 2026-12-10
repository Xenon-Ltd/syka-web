import { ROUTES } from "@/lib/site-links";

export type Audience = "personal" | "business" | "merchant";

/** What the header pill can sit under: a side, or the Home icon. */
export type PillTarget = Audience | "home";

export const AUDIENCES: readonly Audience[] = ["personal", "business", "merchant"];

export function isAudience(value: unknown): value is Audience {
  return typeof value === "string" && (AUDIENCES as readonly string[]).includes(value);
}

const isUnder = (pathname: string, root: string) => pathname === root || pathname.startsWith(`${root}/`);

export function isHomePath(pathname: string): boolean {
  return pathname === ROUTES.home;
}

// Only the three side landing pages and their sub-pages decide the audience.
// Home (/) and every other page serve all audiences, so they keep the side the
// visitor last chose.
export function routeAudience(pathname: string): Audience | null {
  if (isUnder(pathname, ROUTES.personal)) return "personal";
  if (isUnder(pathname, ROUTES.business)) return "business";
  if (isUnder(pathname, ROUTES.merchant)) return "merchant";
  return null;
}

export function resolveAudience(pathname: string, stored: Audience | null): Audience {
  return routeAudience(pathname) ?? stored ?? "personal";
}
