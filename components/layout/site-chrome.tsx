"use client";

import { usePathname } from "next/navigation";
import Header from "@/components/layout/header";
import Footer from "@/components/layout/footer";
import { useMarkFirstPage } from "@/lib/page-switch";
import { ROUTES } from "@/lib/site-links";

// The merchant flow pages. The /merchant landing page keeps the site header and footer.
const appOnlyRoutes = [ROUTES.merchantRegistration, ROUTES.merchantApplications, ROUTES.merchantRecover, ROUTES.merchantDownload];

function useIsAppOnlyRoute() {
  const pathname = usePathname();
  return appOnlyRoutes.some((route) => pathname === route || pathname.startsWith(`${route}/`));
}

// Pages whose hero renders its own header so the hero background runs behind it.
// /business also renders the light header itself for its ?product= and
// ?developer= views, which share the path.
const ownHeaderRoutes: string[] = [ROUTES.home, ROUTES.support, ROUTES.business, ROUTES.coverage, ROUTES.merchant];

export function SiteHeader() {
  useMarkFirstPage();
  const pathname = usePathname();
  if (useIsAppOnlyRoute() || ownHeaderRoutes.includes(pathname)) return null;
  return <Header />;
}

export function SiteFooter() {
  if (useIsAppOnlyRoute()) return null;
  return <Footer />;
}
