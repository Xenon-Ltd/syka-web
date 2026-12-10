"use client";

import { usePathname } from "next/navigation";
import { ROUTES } from "@/lib/site-links";
import SiteFooter from "./site-footer";

export default function Footer() {
  const pathname = usePathname();
  const legalRoute = [ROUTES.privacy, ROUTES.terms, ROUTES.cookies, ROUTES.dataSecurity, ROUTES.support].some((route) => pathname.startsWith(route));
  // The home and merchant landing pages have no product pages of their own, so they link to the business ones.
  const businessStyle = pathname.startsWith(ROUTES.business) || pathname === ROUTES.coverage || pathname === ROUTES.merchant || pathname === ROUTES.home;
  return <SiteFooter variant={legalRoute ? "legal" : businessStyle ? "business" : "personal"} />;
}
