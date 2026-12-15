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

/** The Business hero's floating payment chip, placed on the globe as in Figma (percentages of the globe box). */
function TransferPill() {
  return (
    <div aria-hidden className="pointer-events-none absolute top-0 left-1/2 hidden aspect-square w-[var(--globe)] -translate-x-1/2 lg:block">
      <div className="absolute top-[29.5%] left-[44.2%] flex h-[47px] items-center gap-3 rounded-full border border-[#2e4a7d] bg-[#0a1628]/70 py-2 pr-6 pl-2.5 text-base whitespace-nowrap text-white backdrop-blur-sm">
        <span className="flex size-[29px] items-center justify-center rounded-full bg-[#8fd0f5] text-sm font-bold text-[#0a1628]">$</span>
        <span>−$75,000.00</span>
        <span className="text-[#a9b7cc]">·</span>
        <span>Fedwire</span>
        <span className="text-[#a9b7cc]">· sent</span>
      </div>
    </div>
  );
}

/**
 * The business landing page's opening: dark navbar and hero with a full globe,
 * then the white tagline section, then Solutions. The sphere starts under the
 * hero buttons, and the navy hero background fades into purple across it.
 */
export default function BusinessHeroSolutions({ variant }: { variant: BusinessVariant }) {
  const heroRef = useRef(null);
  const solutionsRef = useRef(null);
  const heroInView = useInView(heroRef, IN_VIEW_OPTS);
  const solutionsInView = useInView(solutionsRef, IN_VIEW_OPTS);

  return (
    <>
      {/* z-10 keeps the header's dropdowns and mobile menu above later sections. */}
      <section ref={heroRef} className={`relative z-10 isolate overflow-hidden bg-xenon-primary ${GLOBE_SIZE}`}>
        <WavyBackground />

        {/* flow-root keeps the header's top margin inside, so the navy starts at the top. */}
        <div className="relative flow-root">
          {/* Navy behind the navbar and hero, fading out across the globe so the
              purple and its wavy texture show at its bottom. */}
          <div
            aria-hidden
            className="absolute inset-0 -z-10 bg-[linear-gradient(180deg,#0a1628_0%,#0a1628_calc(100%-var(--globe)*0.45),rgba(10,22,40,0)_100%)]"
          />

          {/* The hero renders the header (see ownHeaderRoutes in site-chrome) so
              the navy background runs behind the navigation. */}
          <Header tone="dark" />

          <BusinessHeroCopy isInView={heroInView} variant={variant} />

          {/* Pulled up so the sphere's top meets the hero buttons. */}
          <motion.div
            initial={{ transform: "translateY(24px)" }}
            animate={heroInView ? { transform: "translateY(0px)" } : {}}
            transition={{ duration: 0.6, ease: EASE_OUT, delay: 0.25 }}
            className="relative mt-[calc(var(--globe)*-0.0763-40px)] lg:mt-[calc(var(--globe)*-0.0763-56px)]"
          >
            <HeroGlobe framing="full" className="relative left-1/2 aspect-square w-[var(--globe)] max-w-none -translate-x-1/2" />
            {variant === "business" && <TransferPill />}
          </motion.div>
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
