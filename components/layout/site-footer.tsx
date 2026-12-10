import Image from "next/image";
import Link from "next/link";
import { SykaLogoWhite } from "@/assets/icons";
import { PRODUCT_ITEMS } from "@/components/dropdown-pages/product-config";
import { LINKS, liveItems, ROUTES } from "@/lib/site-links";
import FooterLocations from "./footer-locations";

type FooterLink = { label: string; href: string };
type FooterGroup = { title: string; links: FooterLink[] };

// Approved wording, the same on every page.
const ENTITY_STATEMENT =
  "Syka is a product of Xenon Technologies Inc. and its affiliates, Xenon Technology Solutions (Canada) Inc. and Xenon Limited (Ghana). Syka is a financial technology company, not a bank. Xenon Technologies Inc. is registered with FinCEN in the US with registration number (MSB 31000328000712). Payment services are delivered with licensed and regulated partner institutions across multiple jurisdictions. Product availability is subject to KYB/KYC, compliance review, supported corridors and applicable regulatory requirement.";

export default function SiteFooter({ variant }: { variant: "personal" | "business" | "legal" }) {
  const isBusiness = variant !== "personal";
  const side = isBusiness ? "business" : "personal";
  const basePath = isBusiness ? ROUTES.business : ROUTES.personal;
  const company: FooterLink[] = liveItems([
    { label: "About Us", link: LINKS.about },
    { label: "Coverage", link: LINKS.coverage },
    { label: "Blog", link: LINKS.blog },
    { label: "Press", link: LINKS.press },
    { label: "Careers", link: LINKS.careers },
    { label: "Community", link: LINKS.community },
  ]);
  const transparency: FooterLink[] = liveItems([
    { label: "Terms & Conditions", link: LINKS.terms },
    { label: "Privacy Policy", link: LINKS.privacy },
    { label: "Cookie Policy", link: LINKS.cookies },
  ]);
  const groups: FooterGroup[] = [
    { title: "Products", links: PRODUCT_ITEMS.map(({ label, slug }) => ({ label, href: ROUTES.product(slug, side) })) },
    ...(company.length ? [{ title: "Company", links: company }] : []),
    ...(transparency.length ? [{ title: "Legal", links: transparency }] : []),
    { title: "Support", links: [{ label: "Contact Us", href: ROUTES.contactSupport }, { label: "FAQs", href: ROUTES.support }, { label: "API Documentation", href: ROUTES.developer("api-documentation", side) }] },
  ];

  return (
    <footer className="bg-[#151132] px-5 pt-16 pb-8 text-white sm:px-6 lg:pt-[120px] lg:pb-[100px]">
      <div className="mx-auto max-w-[1241px]">
        <div className="grid gap-12 lg:grid-cols-[297px_1fr] lg:gap-12">
          <div>
            <Link href={basePath} aria-label={isBusiness ? "Syka business home" : "Syka personal home"} className="inline-block rounded focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white">
              <Image src={SykaLogoWhite} alt="Syka" className="h-10 w-auto lg:h-12" />
            </Link>
            <p className="mt-5 max-w-[297px] text-sm leading-relaxed text-white/65 lg:text-base">Syka, The Smarter Bridge Between Borders</p>
          </div>
          <div className="grid grid-cols-2 gap-x-6 gap-y-10 md:grid-cols-4">
            {groups.map(({ title, links }) => (
              <nav key={title} aria-label={`${title} footer links`}>
                <h2 className="text-sm font-semibold text-white/55 lg:text-base">{title}</h2>
                <ul className="mt-5 space-y-[14px] text-lg leading-[22px] text-white/75">
                  {links.map(({ label, href }) => (
                    <li key={label}><Link href={href} className="-my-[11px] inline-block rounded py-[11px] transition-colors hover:text-white focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white">{label}</Link></li>
                  ))}
                </ul>
              </nav>
            ))}
          </div>
        </div>
        <p className="mt-12 border-t  border-white/25 pt-12 text-xs leading-relaxed text-white/60 lg:text-lg">
          {ENTITY_STATEMENT}
        </p>
      </div>

      <FooterLocations />

      <p className="mt-12 text-center text-xs text-white/45 lg:mt-14">© {new Date().getFullYear()} Xenon Technologies Inc.</p>
    </footer>
  );
}
