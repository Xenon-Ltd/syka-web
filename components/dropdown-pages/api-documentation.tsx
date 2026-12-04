"use client";

import Image, { type StaticImageData } from "next/image";
import {
  Clock01Icon,
  ComputerAddIcon,
  KeyframesMultipleAddIcon,
  SecurityValidationIcon,
  ShipWheelIcon,
  SourceCodeIcon,
} from "@/assets/icons";
import BusinessAction from "@/components/business/business-action";
import MarketingCTA from "@/components/marketing-cta";
import { LINKS } from "@/lib/site-links";
import ProductHeroShell from "./product-hero-shell";
import { CONTENT, CTA_BUTTON_CLASS, Reveal } from "./shared";

// Developer page, from Figma "Business Prod/API" (node 7732:19755). Copy is word for word.

type Feature = { title: string; description: string; icon: StaticImageData };
type Step = { text: string; icon: StaticImageData };

const features: Feature[] = [
  {
    title: "SDKs in the languages you already use",
    description: "JavaScript, Python, Curl. Drop in, configure once, go live.",
    icon: SourceCodeIcon,
  },
  {
    title: "One API For Every Fintech product.",
    description: "Payments, wallets, virtual accounts, payouts, all accessible from a single integration.",
    icon: KeyframesMultipleAddIcon,
  },
  {
    title: "Production-ready in hours, not weeks",
    description: "Sandbox environment, full test coverage, and clear docs from day one.",
    icon: Clock01Icon,
  },
];

const steps: Step[] = [
  { text: "A single Command. Works with Node, Python, or any REST client. No complex setup.", icon: ComputerAddIcon },
  {
    text: "Your key is generated instantly from the dashboard. Sandbox and production keys are separate and clearly labelled.",
    icon: SecurityValidationIcon,
  },
  {
    text: "Initiate transfers, check balances, create virtual accounts, all through the same consistent API structure.",
    icon: ShipWheelIcon,
  },
];

export default function ApiDocumentationPage() {
  return (
    <>
      <ProductHeroShell
        variant="cream"
        eyebrow="Payment SDK"
        title="Developer-friendly Payment SDKs"
        description="Integrate global payments, wallets and payouts with just a few lines of code."
        ctaLabel="View Docs"
        ctaLink={LINKS.apiDocs}
      >
        <div className="relative aspect-square w-full max-w-[608px] overflow-hidden rounded-2xl">
          <Image
            src="/developer/sdk-hero.jpg"
            alt="A developer typing on a laptop in front of two monitors showing code"
            fill
            priority
            sizes="(min-width: 1280px) 608px, (min-width: 1024px) 50vw, 100vw"
            className="object-cover"
          />
        </div>
      </ProductHeroShell>

      {/* Everything you need (Figma node 7732:19819) */}
      <section className={CONTENT}>
        <Reveal>
          {/* "Pay" is in the Figma text as it stands. */}
          <h2 className="product-section-title max-w-[1220px] text-xenon-gray xl:leading-[70px]">
            Pay Everything You Need To Ship
            <br className="hidden md:block" /> Payments, <span className="text-xenon-brand">Fast</span>
          </h2>
        </Reveal>

        <div className="mt-10 grid gap-4 md:grid-cols-3 lg:mt-[52px]">
          {features.map((feature) => (
            <Reveal key={feature.title}>
              <article className="flex h-full min-h-[260px] flex-col rounded-2xl border-[0.5px] border-[#E6F2FB] bg-[#E4F4FB] p-8 lg:min-h-[300px]">
                <span aria-hidden className="flex size-10 items-center justify-center rounded-lg">
                  <Image src={feature.icon} alt="" width={24} height={24} />
                </span>
                <h3 className="mt-4 text-2xl leading-snug font-bold text-xenon-gray lg:text-[32px] lg:leading-[36px]">{feature.title}</h3>
                <p className="mt-4 text-base leading-relaxed text-xenon-gray lg:text-lg lg:leading-[26px]">{feature.description}</p>
              </article>
            </Reveal>
          ))}
        </div>
      </section>

      {/* How it works, cream band (Figma node 7732:19854) */}
      <section className="product-panel">
        <div className={CONTENT}>
          <div className="product-feature-row">
            <Reveal>
              <p className="text-sm leading-[22px] font-semibold text-[#8893A4] uppercase lg:text-lg">How it works</p>
              <h2 className="product-feature-title mt-4 text-xenon-gray xl:leading-[70px]">
                A Few Lines Of Code
                <br />
                <span className="text-xenon-brand">Global Payments</span>
              </h2>

              <ul className="mt-6 space-y-8">
                {steps.map((step) => (
                  <li key={step.text} className="flex items-start gap-6">
                    <span aria-hidden className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-[#4484CD]">
                      <Image src={step.icon} alt="" width={24} height={24} />
                    </span>
                    <p className="text-base leading-relaxed text-xenon-gray lg:text-lg lg:leading-[26px]">{step.text}</p>
                  </li>
                ))}
              </ul>

              <BusinessAction link={LINKS.apiDocs} className={`${CTA_BUTTON_CLASS} mt-12!`}>
                View full docs
              </BusinessAction>
            </Reveal>

            <Reveal className="order-first lg:order-last">
              {/* Figma layers a contour tile and a phone mockup on a light blue fill (node 8972:9881). */}
              <div className="relative aspect-[608/606] w-full max-w-[608px] overflow-hidden rounded-2xl bg-[#E6F2FB]">
                <Image
                  src="/developer/contour.png"
                  alt=""
                  width={1200}
                  height={1200}
                  sizes="(min-width: 1280px) 1200px, 200vw"
                  className="absolute top-0 left-0 w-[197.4%] max-w-none"
                />
                <Image
                  src="/developer/invoice-phone.png"
                  alt="A phone showing the Syka invoice history, with paid, active and overdue invoices"
                  width={2026}
                  height={1874}
                  sizes="(min-width: 1280px) 1013px, 167vw"
                  className="absolute top-[9.65%] left-[-21.55%] w-[166.6%] max-w-none"
                />
              </div>
            </Reveal>
          </div>
        </div>
      </section>

      <MarketingCTA />
    </>
  );
}
