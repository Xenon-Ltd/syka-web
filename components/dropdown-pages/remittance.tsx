"use client";

import Image from "next/image";
import type { FxRates } from "@/lib/fx-rates";
import CompaniesMarquee from "../business/companies-marquee";
import CustomerTestimonials from "../customer-testimonials";
import FrequentlyAskedQuestions from "../frequently-asked-questions";
import MarketingCTA from "../marketing-cta";
import ProductHeroShell from "./product-hero-shell";
import RemittanceCalculator from "./remittance-calculator";
import RemittanceCorridors from "./remittance-corridors";
import { remittanceFaq } from "./remittance-faq";
import { CONTENT, PointList, ProductCTA, Reveal, type Point } from "./shared";

// Figma "Product page-rem", node 9321:10143.

const CTA_LABEL = "Send money now";
const icon = (name: string) => `/remittance/icons/${name}.svg`;

const reasons = [
  {
    icon: icon("fees"),
    title: "Transparent fees",
    body: "You see the fee, the exchange rate and the exact amount your family will receive before you pay. No surprises at the other end.",
  },
  {
    icon: icon("fast"),
    title: "Fast, fair, and secure transfers",
    body: "Send money back home quickly, with clear fees and competitive exchange rates. Every sender is verified, and funds move through licensed partners.",
  },
  {
    icon: icon("wallet"),
    title: "Arrives straight to their wallet or bank",
    body: "Deliver to mobile money or a bank account, so your family doesn't have to travel to collect cash.",
  },
];

const safetyPoints: Point[] = [
  { iconSrc: icon("verified"), text: "We verify every sender, screen every transfer against sanctions lists and monitor for fraud." },
  { iconSrc: icon("track"), text: "We keep you updated at every step, so you know when your money is on its way and when it reaches home." },
];

const steps: Point[] = [
  { iconSrc: icon("identity"), text: "Create your account and verify your identity with a photo ID and a quick selfie." },
  { iconSrc: icon("send"), text: "Add recipient, their mobile money number or bank details and enter the amount and see exactly what they'll receive." },
  { iconSrc: icon("pay"), text: "Choose how you’d like to pay: debit card, bank transfer, or Interac e-Transfer, depending on where you live." },
  { iconSrc: icon("track"), text: "Track it until it arrives. You and your recipient both get a confirmation." },
];

export default function RemittancePage({ fxRates = null }: { fxRates?: FxRates | null }) {
  return (
    <>
      <ProductHeroShell
        variant="cream"
        eyebrow="Remittance"
        title="Send money home, fast and for less"
        description="Support family in Ghana, Nigeria, Kenya and across Africa. See exactly what they'll receive before you send, with no hidden fees."
        ctaLabel={CTA_LABEL}
      >
        <Image
          src="/remittance/hero.jpg"
          alt="Smiling man using his phone at a café table"
          width={1176}
          height={1176}
          sizes="(max-width: 640px) 100vw, 588px"
          className="mx-auto w-full max-w-[588px] rounded-[14px]"
          priority
        />
      </ProductHeroShell>

      <div className={`${CONTENT} flex justify-center`}>
        <CompaniesMarquee />
      </div>

      <section>
        <Reveal className={`${CONTENT} grid items-center gap-10 lg:grid-cols-[minmax(0,1fr)_446px] xl:max-w-[1123px]`}>
          <div>
            <h2 className="product-section-title max-w-[491px]">Fair fees. No hidden costs.</h2>
            <p className="mt-6 max-w-[492px] text-lg leading-[1.56] text-[#8893A4] lg:text-xl">
              Send money back home for less. Enjoy low, transparent fees, and save more when you send more.
            </p>
          </div>
          <div className="flex justify-center">
            <RemittanceCalculator fxRates={fxRates} />
          </div>
        </Reveal>
      </section>

      <section>
        <div className={CONTENT}>
          <Reveal className="max-w-[770px]">
            <h2 className="product-section-title">Why send with Syka</h2>
            <p className="mt-6 text-lg leading-[1.3] text-[#8893A4] lg:text-2xl lg:leading-[31px]">
              Remittance transfers need to be fast, affordable, and easy to track. Here’s how we help you send money back home with confidence.
            </p>
          </Reveal>
          <Reveal className="mt-10 grid gap-6 lg:grid-cols-3">
            {reasons.map(({ icon: src, title, body }) => (
              <article key={title} className="flex flex-col justify-center gap-3 rounded-[32px] bg-[#E4F4FB] p-7 lg:min-h-[309px] xl:p-[35px]">
                <Image src={src} alt="" width={32} height={32} className="m-1" />
                <h3 className="text-[26px] leading-[1.125] font-bold text-[#1f1a0b] xl:text-[32px]">{title}</h3>
                <p className="text-lg leading-[26px] text-pretty text-xenon-gray">{body}</p>
              </article>
            ))}
          </Reveal>

          <div className="product-feature-row">
            <Reveal>
              <h2 className="product-section-title">Your money is in safe hands</h2>
              <p className="mt-4 text-base leading-relaxed text-pretty text-[#8893A4] md:text-xl">
                Your money moves through licensed and regulated partners, and your recipient is paid in their local currency. You never need to use or hold crypto
              </p>
              <PointList points={safetyPoints} />
            </Reveal>
            <Reveal>
              <Image
                src="/remittance/send-money.webp"
                alt="Send money screen in the Syka app"
                width={1216}
                height={1030}
                sizes="(max-width: 1023px) 100vw, 608px"
                className="w-full rounded-2xl"
              />
            </Reveal>
          </div>
        </div>
      </section>

      <section className="product-panel">
        <div className={CONTENT}>
          <div className="product-feature-row">
            <Reveal>
              <h2 className="product-section-title text-balance">How Remittance works</h2>
              <PointList points={steps} />
              <ProductCTA>{CTA_LABEL}</ProductCTA>
            </Reveal>
            <Reveal>
              <Image
                src="/remittance/accounts.webp"
                alt="Account balance and recent transactions in the Syka app"
                width={1216}
                height={1212}
                sizes="(max-width: 1023px) 100vw, 608px"
                className="w-full rounded-2xl"
              />
            </Reveal>
          </div>
        </div>
      </section>

      <RemittanceCorridors />

      <section>
        <div className={`${CONTENT} product-use-case`}>
          <Reveal>
            <Image
              src="/remittance/moments.jpg"
              alt="Smiling couple looking at a phone and a tablet"
              width={1216}
              height={1024}
              sizes="(max-width: 1023px) 100vw, 608px"
              className="w-full rounded-2xl"
            />
          </Reveal>
          <Reveal>
            <h2 className="mobile-section-title max-w-[365px] text-xenon-gray lg:text-[32px] lg:leading-[1.25]">
              Built for the moments that matter
            </h2>
            <p className="mt-6 max-w-[380px] text-base leading-relaxed text-pretty text-[#8893A4] md:text-lg lg:mt-8 lg:text-xl lg:leading-[1.4]">
              Support your family each month, help pay school fees and medical bills, or send money for weddings, funerals, holidays, and emergencies that can’t wait.
            </p>
            <ProductCTA>{CTA_LABEL}</ProductCTA>
          </Reveal>
        </div>
      </section>

      <CustomerTestimonials />

      <MarketingCTA
        variant="business"
        heading="Your family, a few taps away"
        description="Add your loved one’s details, choose how much to send, and we’ll guide your money safely on its way."
      />

      <FrequentlyAskedQuestions variant="business" items={remittanceFaq} appearance="product" />
    </>
  );
}
