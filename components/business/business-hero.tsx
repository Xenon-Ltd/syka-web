"use client";

import { businessStyles } from "@/lib/business-styles";
import { useIsPageSwitch } from "@/lib/page-switch";
import { cn } from "@/lib/utils";

import BusinessAction from "./business-action";
import HeroGlobe from "./hero-globe";
import Header from "@/components/layout/header";
import { type BusinessVariant, VARIANT_CONTENT } from "./variants";
import { GH, GB, NG, US, MORE } from "@/assets/icons/countries";
import Image from "next/image";
import { useRef } from "react";
import { motion, useInView } from "framer-motion";
import { staggerContainer, IN_VIEW_OPTS, EASE_OUT, riseIn } from "@/lib/animation";

const countryFlags = [
  { src: GH, name: "Ghana" },
  { src: NG, name: "Nigeria" },
  { src: GB, name: "United Kingdom" },
  { src: US, name: "United States" },
  { src: MORE, name: "and more countries" },
];

/** Flags line, headline, subtext and CTAs, shared by the business heroes. */
export function BusinessHeroCopy({ isInView, variant }: { isInView: boolean; variant: BusinessVariant }) {
  const isPageSwitch = useIsPageSwitch();
  const { flagsLine, heading, headingAccent, description, primary } = VARIANT_CONTENT[variant].hero;
  return (
    <motion.div
      variants={staggerContainer}
      initial={isPageSwitch ? "visible" : "hidden"}
      animate={isPageSwitch || isInView ? "visible" : "hidden"}
      className={cn("relative z-10 mx-auto px-5 pt-10 text-center sm:px-6 md:pt-16 lg:pt-[120px] xl:pt-[162px]", variant === "business" ? "max-w-[973px]" : "max-w-[837px]")}
    >
      <motion.div
        variants={riseIn}
        className="flex flex-wrap items-center justify-center gap-x-4 gap-y-3"
      >
        <div className="flex items-center gap-1">
          {countryFlags.map(({ src, name }) => (
            <Image key={name} src={src} alt={name} width={36} height={36} className="size-7 lg:size-9" />
          ))}
        </div>
        <p className="text-base leading-[22px] text-[#F7F7F7] lg:text-lg">
          {flagsLine}
        </p>
      </motion.div>

      <motion.h1
        variants={riseIn}
        className="mx-auto mt-8 text-[40px] font-bold leading-[1.1] text-white md:text-[54px] xl:text-[62px] xl:leading-[80.6px]"
      >
        {heading}
        {headingAccent && (
          <>
            {" "}
            <span className="text-xenon-sky">{headingAccent}</span>
          </>
        )}
      </motion.h1>

      <motion.p
        variants={riseIn}
        className="mx-auto mt-6 max-w-[547px] text-lg leading-[29px] text-white"
      >
        {description}
      </motion.p>

      <motion.div
        variants={riseIn}
        className="mt-8 flex flex-col items-center justify-center gap-4 sm:flex-row sm:items-start"
      >
        <span className="relative inline-flex">
          {/* Soft glow under the primary button, from the design. */}
          <span aria-hidden className="absolute inset-x-3 top-3 -bottom-1.5 rounded-lg bg-[rgba(19,119,188,0.4)] blur-[20px]" />
          {/* Keeps the globe's dots from showing through a disabled (translucent) button. */}
          <span aria-hidden className="absolute inset-0 rounded-lg bg-[#0a1628]" />
          <BusinessAction link={primary.link} className={cn(businessStyles.button, "relative bg-xenon-brand text-white hover:bg-xenon-600")}>
            {primary.label}
          </BusinessAction>
        </span>
        <BusinessAction href="#platform" className={cn(businessStyles.button, "border border-[#D0ECFF] bg-[#0a1628] text-xenon-sky hover:bg-[#13213a]")}>
          See How It Works
        </BusinessAction>
      </motion.div>
    </motion.div>
  );
}

export default function BusinessHero() {
  const ref = useRef(null);
  const isInView = useInView(ref, IN_VIEW_OPTS);

  return (
    // z-10 keeps the header's dropdowns and mobile menu above later sections.
    <section ref={ref} className="relative z-10 isolate overflow-hidden bg-[#0a1628]">
      {/* The hero renders the header (see ownHeaderRoutes in site-chrome) so the
          navy background runs behind the navigation, as in the design. */}
      <Header tone="dark" />

      <BusinessHeroCopy isInView={isInView} variant="merchant" />

      {/* Globe — its top sits level with the buttons, as in the design. */}
      <motion.div
        initial={{ transform: "translateY(24px)" }}
        animate={isInView ? { transform: "translateY(0px)" } : {}}
        transition={{ duration: 0.6, ease: EASE_OUT, delay: 0.25 }}
        className="-mt-10 md:-mt-16 lg:-mt-24"
      >
        <HeroGlobe className="aspect-[8/5] max-h-[540px] md:aspect-[3/1]" />
      </motion.div>
    </section>
  );
}
