"use client";
import { MenuIcon, SykaLogoWhite } from "@/assets/icons";
import { SykaLogo } from "@/assets/images";
import {
  DEVELOPER_ITEMS,
  type DeveloperSlug,
} from "@/components/dropdown-pages/developer-config";
import {
  PRODUCT_ITEMS,
  type ProductSlug,
} from "@/components/dropdown-pages/product-config";
import { cn } from "@/lib/utils";
import BusinessAction from "@/components/business/business-action";
import { LINKS, liveItems, ROUTES } from "@/lib/site-links";
import {
  BookText,
  BriefcaseBusiness,
  ChevronDown,
  CreditCard,
  FileCode2,
  Globe2,
  HandCoins,
  Landmark,
  Megaphone,
  Newspaper,
  ReceiptText,
  Send,
  Sparkles,
  WalletCards,
  X,
  type LucideIcon,
} from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import AudienceSwitch from "@/components/layout/audience-switch";
import { useAudience, usePillAudience } from "@/components/layout/use-audience";
import { isHomePath } from "@/lib/audience";
import React, { useEffect, useRef, useState } from "react";

type DropdownItem = {
  label: string;
  href: string;
  icon: LucideIcon;
};

type TopLevelItem =
  | {
      label: string;
      type: "link";
      href: string;
    }
  | {
      label: string;
      type: "dropdown";
      items: DropdownItem[];
    };

const companyItem: TopLevelItem = {
  label: "Company",
  type: "dropdown",
  items: liveItems([
    { label: "About Us", link: LINKS.about, icon: Sparkles },
    { label: "Coverage", link: LINKS.coverage, icon: Globe2 },
    { label: "Blog", link: LINKS.blog, icon: BookText },
    { label: "Press", link: LINKS.press, icon: Newspaper },
    { label: "Careers", link: LINKS.careers, icon: BriefcaseBusiness },
    { label: "Community", link: LINKS.community, icon: Megaphone },
  ]),
};

const supportItem: TopLevelItem = {
  label: "Support",
  type: "link",
  href: ROUTES.support,
};

/** "dark": transparent over a navy hero, as on the support hub. */
type HeaderTone = "light" | "dark";

const Header = ({ tone = "light" }: { tone?: HeaderTone }) => {
  const [isSheetOpen, setIsSheetOpen] = useState(false);
  const [openDropdown, setOpenDropdown] = useState<string | null>(null);
  const [hoveredDropdown, setHoveredDropdown] = useState<string | null>(null);
  const pathname = usePathname();
  const dropdownContainerRef = useRef<HTMLDivElement>(null);
  const menuButtonRef = useRef<HTMLButtonElement>(null);
  const closeMenuButtonRef = useRef<HTMLButtonElement>(null);
  const menuPanelRef = useRef<HTMLDivElement>(null);
  const wasMenuOpenRef = useRef(false);
  const audience = useAudience(pathname);
  const isHome = isHomePath(pathname);
  const { pillAudience, canSlide } = usePillAudience(isHome ? "home" : audience);
  // Home and the merchant side have no product or developer pages of their own; they use the business ones.
  const isBusinessSide = isHome || audience !== "personal";
  const isDark = tone === "dark";
  const logo = isDark ? SykaLogoWhite : SykaLogo;
  const primarySignup = audience === "merchant" ? LINKS.merchantApply : isBusinessSide ? LINKS.businessSignup : LINKS.personalSignup;
  const side = isBusinessSide ? "business" : "personal";
  const productIcons: Record<ProductSlug, LucideIcon> = {
    "virtual-account": Landmark,
    "virtual-card": CreditCard,
    invoicing: ReceiptText,
    payments: Send,
    remittance: HandCoins,
    "treasury-management": WalletCards,
  };
  const developerIcons: Record<DeveloperSlug, LucideIcon> = {
    "api-documentation": FileCode2,
  };

  const productsItem: TopLevelItem = {
    label: "Products",
    type: "dropdown",
    items: PRODUCT_ITEMS.map((item) => ({
      label: item.label,
      href: ROUTES.product(item.slug, side),
      icon: productIcons[item.slug],
    })),
  };
  const developersItem: TopLevelItem = {
    label: "Developers",
    type: "dropdown",
    items: DEVELOPER_ITEMS.map((item) => ({
      label: item.label,
      href: ROUTES.developer(item.slug, side),
      icon: developerIcons[item.slug],
    })),
  };

  const navItems: TopLevelItem[] = [productsItem, companyItem, supportItem, developersItem];
  const activeDropdown = openDropdown ?? hoveredDropdown;

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (
        dropdownContainerRef.current &&
        !dropdownContainerRef.current.contains(event.target as Node)
      ) {
        setOpenDropdown(null);
        setHoveredDropdown(null);
      }
    };

    const handleKeydown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        // Closing a desktop menu hides the link that has focus; return focus to its button.
        const openTrigger = dropdownContainerRef.current?.querySelector<HTMLButtonElement>('button[aria-expanded="true"]');
        if (openTrigger && dropdownContainerRef.current?.contains(document.activeElement)) openTrigger.focus();
        setOpenDropdown(null);
        setHoveredDropdown(null);
        setIsSheetOpen(false);
        return;
      }

      if (event.key === "Tab" && isSheetOpen && menuPanelRef.current) {
        const focusableElements = menuPanelRef.current.querySelectorAll<HTMLElement>(
          'a[href], button:not([disabled])',
        );
        const firstElement = focusableElements[0];
        const lastElement = focusableElements[focusableElements.length - 1];

        if (!firstElement || !lastElement) return;
        if (event.shiftKey && document.activeElement === firstElement) {
          event.preventDefault();
          lastElement.focus();
        } else if (!event.shiftKey && document.activeElement === lastElement) {
          event.preventDefault();
          firstElement.focus();
        }
      }
    };

    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("keydown", handleKeydown);

    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleKeydown);
    };
    }, [isSheetOpen]);

  useEffect(() => {
    if (isSheetOpen) {
      document.body.style.overflow = "hidden";
      closeMenuButtonRef.current?.focus();
    } else {
      document.body.style.overflow = "";
      if (wasMenuOpenRef.current) menuButtonRef.current?.focus();
    }

    wasMenuOpenRef.current = isSheetOpen;
    return () => {
      document.body.style.overflow = "";
    };
  }, [isSheetOpen]);

  return (
    <header className="relative z-40 my-5 flex w-full max-w-[1268px] flex-row items-center justify-between px-5 sm:px-6 lg:mx-auto xl:my-10">
      <div className="hidden lg:flex lg:items-center lg:gap-4 xl:gap-10">
        <Link href={ROUTES.home} aria-label="Go to Syka home">
          <Image
            src={logo}
            className="h-11 w-[112px] object-contain object-left xl:h-[50px] xl:w-[127px]"
            alt="Syka Logo"
          />
        </Link>
        <AudienceSwitch pillAudience={pillAudience} canSlide={canSlide} tone={tone} />
      </div>

      <nav ref={dropdownContainerRef} className="hidden lg:block">
        <ul className={cn("flex items-center gap-5 xl:gap-8", isDark ? "text-white" : "text-[#3D4756]")}>
          {navItems.map((item) =>
            item.type === "link" ? (
              <li key={item.label}>
                <Link
                  href={item.href}
                  className={cn("-my-2 inline-block py-2 text-base font-medium transition-colors", isDark ? "hover:text-white/75" : "hover:text-[#1F2238]")}
                >
                  {item.label}
                </Link>
              </li>
            ) : (
              <li
                key={item.label}
                className="group relative"
                onMouseEnter={() => setHoveredDropdown(item.label)}
                onMouseLeave={() => setHoveredDropdown(null)}
                onBlur={(event) => {
                  if (
                    activeDropdown === item.label &&
                    !event.currentTarget.contains(
                      event.relatedTarget as Node | null,
                    )
                  ) {
                    setOpenDropdown(null);
                    setHoveredDropdown(null);
                  }
                }}
              >
                <button
                  type="button"
                  aria-expanded={activeDropdown === item.label}
                  className={cn(
                    "flex items-center gap-1 text-base font-medium transition-[color,background-color,border-color,scale] focus-visible:outline-2 focus-visible:outline-offset-4",
                    isDark
                      ? "text-white hover:text-white/75 focus-visible:outline-white"
                      : "text-[#3D4756] hover:text-[#1F2238] focus-visible:outline-[#1F2238]",
                  )}
                  onClick={() =>
                    setOpenDropdown((prev) => (prev === item.label ? null : item.label))
                  }
                >
                  <span>{item.label}</span>
                  <ChevronDown className={cn("size-4 transition-[rotate] duration-150 ease-out", activeDropdown === item.label && "rotate-180")} />
                </button>
                <div
                  className={cn(
                    "absolute top-full left-0 z-[120] min-w-52 origin-top-left pt-2 transition-[opacity,scale,visibility] ease-out",
                    activeDropdown === item.label ? "visible scale-100 opacity-100 duration-150" : "invisible scale-[0.97] opacity-0 duration-100",
                  )}
                >
                  <div className="rounded-xl border border-[#E6E8F1] bg-white p-2 shadow-lg">
                    <ul className="space-y-1">
                      {item.items.map((subItem) => (
                        <li key={subItem.label}>
                          <Link
                            href={subItem.href}
                            className="flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium text-[#4A4E66] transition-colors hover:bg-[#F5F7FB] hover:text-[#1F2238]"
                            onClick={() => {
                              setOpenDropdown(null);
                              setHoveredDropdown(null);
                            }}
                          >
                            <span
                              className="inline-flex size-8 shrink-0 items-center justify-center rounded-xl bg-[#8CC3DE] text-white"
                            >
                              <subItem.icon className="size-4" />
                            </span>
                            <span>{subItem.label}</span>
                          </Link>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>
              </li>
            ),
          )}
        </ul>
      </nav>

      <BusinessAction link={primarySignup} unavailableLabel={null} className="hidden h-12 rounded-lg bg-xenon px-5 text-base font-semibold text-white hover:bg-xenon-600 lg:inline-flex xl:w-[183px]">
        Get started
      </BusinessAction>

      <div className="flex w-full items-center justify-between lg:hidden">
        <Link href={ROUTES.home} aria-label="Go to Syka home">
          <Image
            src={logo}
            className="h-11 w-[112px] object-contain object-left"
            alt="Syka Logo"
          />
        </Link>
        <button
          ref={menuButtonRef}
          onClick={() => setIsSheetOpen((prev) => !prev)}
          className={isDark ? "text-white" : "text-[#2094DF]"}
          aria-label="Toggle menu"
          aria-expanded={isSheetOpen}
          aria-controls="mobile-navigation"
        >
          <MenuIcon />
        </button>
      </div>

      <div
        id="mobile-navigation"
        ref={menuPanelRef}
        role="dialog"
        aria-modal="true"
        aria-label="Mobile navigation"
        // Closed, the panel is only slid off-screen; inert + invisible keep it
        // out of the tab order and the accessibility tree. Visibility flips
        // after the slide, so the closing animation still plays.
        inert={!isSheetOpen}
        className={cn(
          "fixed top-0 left-0 z-50 h-full w-full overflow-y-auto bg-white transition-[translate,visibility] duration-300 ease-[var(--ease-drawer)]",
          isSheetOpen ? "visible translate-x-0" : "invisible -translate-x-full",
        )}
      >
        <div className="flex items-center justify-between border-b border-[#ECEEF5] px-4 py-4">
          <Link href={ROUTES.home} aria-label="Go to Syka home">
            <Image src={SykaLogo} className="h-10 w-auto" alt="Syka Logo" />
          </Link>
          <button
            ref={closeMenuButtonRef}
            onClick={() => setIsSheetOpen(false)}
            className="text-[#2094DF]"
            aria-label="Close menu"
          >
            <X className="size-6" />
          </button>
        </div>

        <div className="px-4 pt-5">
          <AudienceSwitch pillAudience={pillAudience} canSlide={canSlide} onNavigate={() => setIsSheetOpen(false)} />
        </div>

        <nav className="mt-8 flex flex-col gap-8 px-4 pb-10">
          {navItems.map((item) =>
            item.type === "link" ? (
              <Link
                onClick={() => setIsSheetOpen(false)}
                href={item.href}
                key={item.label}
                className="text-base font-semibold text-[#1F2238]"
              >
                {item.label}
              </Link>
            ) : (
              <section key={item.label}>
                <p className="mb-3 text-xs font-semibold tracking-[0.14em] text-[#8B90A6] uppercase">
                  {item.label}
                </p>
                <ul className="space-y-3">
                  {item.items.map((subItem) => (
                    <li key={subItem.label}>
                      <Link
                        onClick={() => setIsSheetOpen(false)}
                        href={subItem.href}
                        className="flex items-center gap-3 text-base text-[#343955]"
                      >
                        <span className="inline-flex size-7 shrink-0 items-center justify-center rounded-lg bg-[#8CC3DE] text-white">
                          <subItem.icon className="size-3.5" />
                        </span>
                        <span>{subItem.label}</span>
                      </Link>
                    </li>
                  ))}
                </ul>
              </section>
            ),
          )}
        </nav>
      </div>
    </header>
  );
};

export default Header;
