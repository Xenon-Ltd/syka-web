"use client";

import Image from "next/image";
import { useRef } from "react";
import { useInView } from "framer-motion";
import { WavyBackgroundDesign } from "@/assets/images";
import Header from "@/components/layout/header";
import { IN_VIEW_OPTS } from "@/lib/animation";
import { BusinessHeroCopy } from "./business-hero";
import BusinessTagline from "./business-tagline";
import HalftoneGlobe from "./halftone-globe";
import PaymentReceipt from "./payment-receipt";
import BusinessSolutions from "./business-solutions";
import { SolutionsContent } from "./solutions-and-platform";
import { type BusinessVariant, VARIANT_CONTENT } from "./variants";

function WavyBackground() {
  return (
    <Image
      src={WavyBackgroundDesign}
      alt=""
      aria-hidden
      fill
      sizes="100vw"
      className="pointer-events-none -z-20 object-cover select-none"
    />
  );
}

/**
 * The business landing page's opening: dark navbar and a navy hero (Figma node
 * 8755:21624), then the white tagline section, then Solutions. Both variants
 * show the halftone globe; Business adds a payment receipt that pops up on it.
 */
export default function BusinessHeroSolutions({ variant }: { variant: BusinessVariant }) {
  const heroRef = useRef(null);
  const solutionsRef = useRef(null);
  const heroInView = useInView(heroRef, IN_VIEW_OPTS);
  const solutionsInView = useInView(solutionsRef, IN_VIEW_OPTS);

  return (
    <>
      {/* z-10 keeps the header's dropdowns and mobile menu above later sections. */}
      <section ref={heroRef} className="relative z-10 isolate overflow-hidden bg-[#0a1628] lg:h-[1132px]">
        {/* flow-root keeps the header's top margin inside, so the navy starts at the top. */}
        <div className="relative flow-root">
          {/* The hero renders the header (see ownHeaderRoutes in site-chrome) so
              the navy background runs behind the navigation. */}
          <Header tone="dark" />

          <BusinessHeroCopy isInView={heroInView} variant={variant} />
        </div>

        {/* Follows the buttons on small screens; sits near the hero's bottom edge on desktop. */}
        <HalftoneGlobe
          tone="white"
          isInView={heroInView}
          className="relative -mt-[88px] md:-mt-[100px] lg:absolute lg:bottom-[34px] lg:mt-0"
        >
          {variant === "business" && (
            <PaymentReceipt
              isInView={heroInView}
              className="absolute top-[35%] left-1/2 -translate-x-1/2 lg:top-[42%]"
            />
          )}
        </HalftoneGlobe>
      </section>

      <BusinessTagline variant={variant} />

      <section
        ref={solutionsRef}
        id="solutions"
        className="business-solutions relative isolate scroll-mt-8 overflow-hidden bg-xenon-primary"
      >
        <WavyBackground />
        <div className="mx-auto max-w-[1268px] px-5 py-16 sm:px-6 md:py-24 lg:py-32 xl:pb-[255px]">
          {variant === "business" ? (
            <BusinessSolutions isInView={solutionsInView} />
          ) : (
            <SolutionsContent isInView={solutionsInView} institutions={VARIANT_CONTENT.merchant.institutions} />
          )}
        </div>
      </section>
    </>
  );
}
