import Image from "next/image";
import BusinessAction from "@/components/business/business-action";
import Header from "@/components/layout/header";
import { hero } from "./content";
import PaymentChip from "./payment-chip";

/** Figma node 8984:9488. The header sits inside the hero so the gradient runs behind it. */
export default function MerchantHero() {
  return (
    <section
      aria-labelledby="merchant-hero-heading"
      className="relative isolate overflow-hidden bg-[linear-gradient(to_bottom,#ffffff_0%,rgba(229,240,248,0.7)_22%,#e5f0f8_100%)]"
    >
      <Header />

      <div className="mx-auto max-w-[1100px] px-5 pt-6 text-center sm:px-6 lg:pt-10">
        <h1
          id="merchant-hero-heading"
          className="mx-auto max-w-[1040px] text-[36px] leading-[1.15] font-bold tracking-[-0.01em] text-[#3D4756] sm:text-[48px] lg:text-[62px] lg:leading-[75.64px]"
        >
          {hero.heading}
        </h1>
        <p className="mx-auto mt-6 max-w-[780px] text-lg leading-[1.45] text-balance text-[#3D4756] lg:mt-8 lg:text-[23px] lg:leading-[32.2px]">
          {hero.description}
        </p>
        <div className="mt-8 flex flex-col items-center justify-center gap-4 sm:flex-row sm:gap-8 lg:mt-12">
          <BusinessAction
            link={hero.primaryAction.link}
            className="min-h-12 w-full rounded-lg bg-[#1377BC] px-5 py-3 text-base leading-6 text-white shadow-[0_1px_2px_rgba(16,24,40,0.05)] hover:bg-[#0F67A3] sm:w-[183px]"
          >
            {hero.primaryAction.label}
          </BusinessAction>
          <BusinessAction
            href={hero.secondaryAction.href}
            className="min-h-12 px-2 text-base leading-[22.4px] font-bold text-[#1377BC] hover:text-[#0F67A3]"
          >
            {hero.secondaryAction.label}
          </BusinessAction>
        </div>
      </div>

      <div className="relative mx-auto -mt-6 h-[240px] w-full sm:h-[360px] lg:-mt-[95px] lg:h-[506px]">
        <Image
          src="/merchant/halftone-globe.png"
          alt=""
          fill
          priority
          sizes="100vw"
          className="pointer-events-none object-cover object-top"
        />
        <PaymentChip {...hero.payment} className="absolute top-[59%] left-1/2 -translate-x-1/2 lg:translate-x-0" />
      </div>

      {/* Fades the globe into the white section below (Figma node 9015:9549). */}
      <div aria-hidden className="pointer-events-none absolute inset-x-0 bottom-0 h-32 bg-gradient-to-b from-white/0 to-white" />
    </section>
  );
}
