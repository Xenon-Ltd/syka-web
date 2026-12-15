"use client";

import { useRef } from "react";
import Image, { type StaticImageData } from "next/image";
import { motion, useInView } from "framer-motion";
import { GH, KE, MORE, NG, TZ, UG, ZA } from "@/assets/icons/countries";
import {
  BulkPaymentsMockup,
  CrossBorderPaymentMockup,
  InvoicingMockup,
  TreasuryDashboardMockup,
} from "@/assets/images";
import { EASE_OUT, IN_VIEW_OPTS, fadeUp, staggerContainer } from "@/lib/animation";
import { businessStyles } from "@/lib/business-styles";
import { ROUTES } from "@/lib/site-links";
import { cn } from "@/lib/utils";
import BusinessAction from "./business-action";

const FLAGS = [
  { src: GH, name: "Ghana" },
  { src: NG, name: "Nigeria" },
  { src: KE, name: "Kenya" },
  { src: ZA, name: "South Africa" },
  { src: UG, name: "Uganda" },
  { src: TZ, name: "Tanzania" },
  { src: MORE, name: "and more countries" },
];

type Row = {
  title: string;
  body: string;
  button: { label: string; href: string };
  mockup: { src: StaticImageData; alt: string; position: string };
  flags?: boolean;
  /** Image on the right, text on the left (desktop). */
  reverse?: boolean;
  /** Row surface and the text block's offsets from the Figma frame (desktop). */
  surface: string;
  textSpacing: string;
};

const SUPPORTED_COUNTRIES = `${ROUTES.business}#supported-countries`;
const TREASURY = ROUTES.product("treasury-management", "business");

const ROWS: Row[] = [
  {
    title: "Cross-Border Payment Processing",
    body: "Hold and convert USD, GBP and EUR when it works for your business. To get paid, share your account details in any of these currencies or send an invoice with a payment link. Create virtual cards for online purchases, software and ads, and set your own spending limits.",
    button: { label: "See Supported Corridors", href: SUPPORTED_COUNTRIES },
    mockup: { src: CrossBorderPaymentMockup, alt: "Cross-border payment transaction list", position: "object-left" },
    flags: true,
    surface: "border border-[#f0f0f0] bg-white",
    textSpacing: "lg:pt-[26px] lg:pb-10",
  },
  {
    title: "Invoicing",
    body: "Create professional invoices for your clients and see who’s paid and who hasn’t. If a payment is still outstanding, you can send a friendly reminder.",
    button: { label: "Learn About Treasury", href: TREASURY },
    mockup: { src: InvoicingMockup, alt: "Invoice history in the Syka dashboard", position: "object-right" },
    reverse: true,
    surface: "bg-[#fbfbf2]",
    textSpacing: "lg:pt-[57px] lg:pb-[43px]",
  },
  {
    title: "Bulk and recurring payments",
    body: "Save time by paying multiple suppliers or contractors at once. For regular expenses, set up recurring payments so you don’t have to schedule each one yourself.",
    button: { label: "See Supported Corridors", href: SUPPORTED_COUNTRIES },
    mockup: { src: BulkPaymentsMockup, alt: "Bulk payment spreadsheet verification", position: "object-left" },
    surface: "border border-[#f0f0f0] bg-white",
    textSpacing: "lg:pt-20 lg:pb-10",
  },
  {
    title: "Treasury Management and Yield",
    body: "Businesses and institutions holding USDC or USDT balances on Syka earn yield on idle funds through our treasury management suite with full liquidity. Treasury tools give your institution full control over currency strategy.",
    button: { label: "Learn About Treasury", href: TREASURY },
    mockup: { src: TreasuryDashboardMockup, alt: "Treasury management dashboard with multi-currency wallets and FX rates", position: "object-right" },
    reverse: true,
    surface: "bg-[#fbfbf2]",
    textSpacing: "lg:pt-[43px] lg:pb-[43px]",
  },
];

/** The Business page's "The Platform" section: four feature rows. */
export default function BusinessPlatform() {
  const ref = useRef(null);
  const isInView = useInView(ref, IN_VIEW_OPTS);

  return (
    <section ref={ref} id="platform" className="mx-auto w-full max-w-[1268px] scroll-mt-8 px-5 sm:px-6">
      <motion.div variants={staggerContainer} initial="hidden" animate={isInView ? "visible" : "hidden"}>
        <motion.p variants={fadeUp} className={cn(businessStyles.eyebrow, "text-[#7A89A2]")}>
          The Platform
        </motion.p>
        <motion.h2
          variants={fadeUp}
          className="mt-3 max-w-[643px] text-3xl font-bold capitalize leading-tight text-xenon-gray md:text-[40px] md:leading-[52px]"
        >
          Everything your Business needs to execute <span className="text-xenon-brand">cross-border</span> payments.
        </motion.h2>
      </motion.div>

      <div className="mt-10 space-y-10">
        {ROWS.map((row, index) => (
          <motion.div
            key={row.title}
            initial={{ opacity: 0, transform: "translateY(28px)" }}
            animate={isInView ? { opacity: 1, transform: "translateY(0px)" } : {}}
            transition={{ duration: 0.5, ease: EASE_OUT, delay: index * 0.08 }}
            className={cn(
              "platform-row grid overflow-hidden rounded-3xl p-6 md:p-8 lg:gap-[50px] lg:px-10 lg:py-0",
              row.reverse ? "lg:grid-cols-[minmax(0,1fr)_minmax(0,573px)]" : "lg:grid-cols-[minmax(0,573px)_minmax(0,1fr)]",
              row.surface,
            )}
          >
            <div
              className={cn(
                "relative order-1 mx-auto aspect-[573/396] w-full max-w-[573px] self-center lg:mx-0",
                row.reverse && "lg:order-2",
              )}
            >
              <Image
                src={row.mockup.src}
                alt={row.mockup.alt}
                fill
                placeholder="blur"
                sizes="(max-width: 1023px) min(100vw, 573px), 573px"
                className={cn("object-contain", row.mockup.position)}
              />
            </div>

            <div className={cn("order-2 mt-8 flex flex-col justify-between gap-8 lg:mt-0", row.reverse && "lg:order-1", row.textSpacing)}>
              <div>
                <h3 className={cn(businessStyles.cardHeading, "text-xenon-gray")}>{row.title}</h3>
                <p className={cn(businessStyles.body, "mt-4 max-w-[507px] text-[#8893A4]", row.reverse && "lg:max-w-[432px]")}>
                  {row.body}
                </p>
                {row.flags && (
                  <div className="mt-6 flex flex-wrap items-center gap-1">
                    {FLAGS.map(({ src, name }) => (
                      <Image key={name} src={src} alt={name} width={36} height={36} className="size-9" />
                    ))}
                  </div>
                )}
              </div>
              <div>
                <BusinessAction href={row.button.href} className={cn(businessStyles.button, "bg-[#413787] text-white hover:bg-xenon-primary/90")}>
                  {row.button.label}
                </BusinessAction>
              </div>
            </div>
          </motion.div>
        ))}
      </div>
    </section>
  );
}
