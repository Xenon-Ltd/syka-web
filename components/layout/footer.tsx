"use client";

import { usePathname } from "next/navigation";
import { ROUTES } from "@/lib/site-links";
import SiteFooter from "./site-footer";

export default function Footer() {
  const pathname = usePathname();
  const legalRoute = [ROUTES.privacy, ROUTES.terms, ROUTES.cookies, ROUTES.dataSecurity, ROUTES.support].some((route) => pathname.startsWith(route));
  // The merchant landing page has no product pages of its own, so it links to the business ones.
  const businessStyle = pathname.startsWith(ROUTES.business) || pathname === ROUTES.coverage || pathname === ROUTES.merchant;
  return <SiteFooter variant={legalRoute ? "legal" : businessStyle ? "business" : "personal"} />;
}
