"use client";

import Image from "next/image";
import { useRef } from "react";
import { motion, useInView } from "framer-motion";
import { WavyBackgroundDesign } from "@/assets/images";
import Header from "@/components/layout/header";
import { EASE_OUT, IN_VIEW_OPTS } from "@/lib/animation";
import { BusinessHeroCopy } from "./business-hero";
import BusinessTagline from "./business-tagline";
import HeroGlobe from "./hero-globe";
import BusinessSolutions from "./business-solutions";
import { SolutionsContent } from "./solutions-and-platform";
import { type BusinessVariant, VARIANT_CONTENT } from "./variants";

// --globe is the globe's square size. Its sphere has a radius of
// --globe / 2 / 1.18 (see FULL_FIT in globe-scene), so its top sits
// 0.0763 × --globe below the box's top edge.
const GLOBE_SIZE = "[--globe:94vw] sm:[--globe:100vw] lg:[--globe:min(1100px,100vw)]";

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

/** The "−$75,000.00 · Fedwire · sent" chip on the globe (Figma node 8755:21628), desktop only. */
function PaymentPill() {
  return (
    <div aria-hidden className="pointer-events-none absolute top-[180px] left-[calc(50%-65px)] hidden h-[47px] items-center gap-3 rounded-full border-[1.8px] border-[rgba(121,192,232,0.35)] bg-[rgba(10,22,40,0.88)] py-[7px] pr-[17px] pl-[9px] text-[20px] leading-5 whitespace-nowrap lg:flex">
      <span className="flex size-[29px] items-center justify-center rounded-full bg-[#8ECBEE] text-lg font-bold text-[#0a1628]">$</span>
      <span className="font-medium text-[#F8FAFC]">−$75,000.00</span>
      <span className="text-[#94A3B8]">·</span>
      <span className="text-[#DBE7F7]">Fedwire</span>
      <span className="text-[#94A3B8]">· sent</span>
    </div>
  );
}

/**
 * The business landing page's opening: dark navbar and a navy hero (Figma node
 * 8755:21624), then the white tagline section, then Solutions. The sphere starts
 * under the hero buttons and the hero's bottom edge crops it (1132px on desktop).
 */
export default function BusinessHeroSolutions({ variant }: { variant: BusinessVariant }) {
  const heroRef = useRef(null);
  const solutionsRef = useRef(null);
  const heroInView = useInView(heroRef, IN_VIEW_OPTS);
  const solutionsInView = useInView(solutionsRef, IN_VIEW_OPTS);

  return (
    <>
      {/* z-10 keeps the header's dropdowns and mobile menu above later sections. */}
      <section ref={heroRef} className={`relative z-10 isolate overflow-hidden bg-[#0a1628] lg:h-[1132px] ${GLOBE_SIZE}`}>
        {/* flow-root keeps the header's top margin inside, so the navy starts at the top. */}
        <div className="relative flow-root">
          {/* The hero renders the header (see ownHeaderRoutes in site-chrome) so
              the navy background runs behind the navigation. */}
          <Header tone="dark" />

          <BusinessHeroCopy isInView={heroInView} variant={variant} />

          {/* Shows the top of the sphere; the section's overflow crops the rest.
              flow-root stops the globe's negative margin from collapsing through. */}
          <div className="relative flow-root h-[calc(var(--globe)*0.42)] lg:h-auto">
            {/* Pulled up so the sphere's top meets the hero buttons. */}
            <motion.div
              initial={{ transform: "translateY(24px)" }}
              animate={heroInView ? { transform: "translateY(0px)" } : {}}
              transition={{ duration: 0.6, ease: EASE_OUT, delay: 0.25 }}
              className="relative mt-[calc(var(--globe)*-0.0763-40px)] lg:mt-[calc(var(--globe)*-0.0763-56px)]"
            >
              <HeroGlobe framing="full" className="relative left-1/2 aspect-square w-[var(--globe)] max-w-none -translate-x-1/2" />
            </motion.div>
            <PaymentPill />
          </div>
        </div>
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
