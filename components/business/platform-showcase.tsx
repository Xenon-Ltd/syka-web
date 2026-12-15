"use client";

import { businessStyles } from "@/lib/business-styles";
import { cn } from "@/lib/utils";

import { MerchantPlatformMockup, MerchantComplianceShield } from "@/assets/images";
import Image from "next/image";
import BusinessAction from "./business-action";
import { VARIANT_CONTENT } from "./variants";
import { LINKS } from "@/lib/site-links";
import { useRef } from "react";
import { motion, useInView } from "framer-motion";
import {
  fadeUp,
  staggerContainer,
  IN_VIEW_OPTS,
  EASE_OUT,
} from "@/lib/animation";

/** The Merchant page's platform rows. The Business page uses BusinessPlatform. */
export default function PlatformShowcase() {
  const { platform, kyc } = VARIANT_CONTENT.merchant;
  const ref = useRef(null);
  const isInView = useInView(ref, IN_VIEW_OPTS);

  return (
    <section
      ref={ref}
      id="platform"
      className={cn(businessStyles.sectionSpacing, "mx-auto max-w-[1268px] scroll-mt-8 px-5 sm:px-6")}
    >
      {/* Heading */}
      <motion.div
        variants={staggerContainer}
        initial="hidden"
        animate={isInView ? "visible" : "hidden"}
        className="mb-10"
      >
        <motion.p
          variants={fadeUp}
          className={cn(businessStyles.eyebrow, "text-[#7A89A2]")}
        >
          The Platform
        </motion.p>
        <motion.h2
          variants={fadeUp}
          className={cn(businessStyles.sectionHeading, "mt-3 max-w-[643px] text-xenon-gray lg:mt-5")}
        >
          Everything Your Institution Needs To Execute{" "}
          <span className="text-xenon-brand">Cross-Border</span> Payments.
        </motion.h2>
      </motion.div>

      <div className="space-y-10">
        {/* Row 1 — Syka Merchant Platform */}
        <motion.div
          initial={{ opacity: 0, transform: "translateY(28px)" }}
          animate={isInView ? { opacity: 1, transform: "translateY(0px)" } : {}}
          transition={{ duration: 0.5, ease: EASE_OUT }}
          className="platform-row grid items-center gap-8 overflow-hidden rounded-2xl bg-[#fbfbf2] p-6 md:p-8 lg:grid-cols-2 lg:gap-10 lg:rounded-2xl lg:p-10"
        >
          <div>
            <h3 className={cn(businessStyles.cardHeading, "text-xenon-gray")}>
              {platform.title}
            </h3>
            <p className={cn(businessStyles.body, "mt-4 max-w-[620px] text-[#8893A4]")}>
              {platform.body}
            </p>
            <BusinessAction link={LINKS.sales} className={cn(businessStyles.button, "mt-8 bg-[#413787] text-white hover:bg-xenon-primary/90")}>
              {platform.button}
            </BusinessAction>
          </div>
          {/* On phones the mockups zoom into their top-left so the UI stays legible. */}
          <div className="relative mx-auto aspect-[732/396] w-full max-w-[732px] lg:mx-0 lg:aspect-auto lg:max-w-none lg:h-[340px] max-sm:overflow-hidden max-sm:rounded-2xl">
            <Image
              src={MerchantPlatformMockup}
              alt="Syka Merchant Platform transaction approvals dashboard"
              fill
              placeholder="blur"
              sizes="(max-width: 639px) 160vw, (max-width: 1023px) min(100vw, 732px), 50vw"
              className="object-contain max-sm:origin-top-left max-sm:scale-[1.6]"
            />
          </div>
        </motion.div>

        {/* Row 4 — KYC and Compliance Infrastructure */}
        <motion.div
          initial={{ opacity: 0, transform: "translateY(28px)" }}
          animate={isInView ? { opacity: 1, transform: "translateY(0px)" } : {}}
          transition={{ duration: 0.5, ease: EASE_OUT, delay: 0.24 }}
          className="platform-row grid items-center gap-8 overflow-hidden rounded-2xl bg-[#fafafa] p-6 md:p-8 lg:grid-cols-2 lg:gap-10 lg:rounded-2xl lg:p-10"
        >
          <div className="lg:order-2">
            <h3 className={cn(businessStyles.cardHeading, "text-xenon-gray")}>
              {kyc.title}
            </h3>
            <p className={cn(businessStyles.body, "mt-4 max-w-[620px] text-[#8893A4]")}>
              {kyc.body}
            </p>
            <BusinessAction link={LINKS.sales} className={cn(businessStyles.button, "mt-8 bg-[#413787] text-white hover:bg-xenon-primary/90")}>
              {kyc.button}
            </BusinessAction>
          </div>
          <div className="relative mx-auto aspect-[573/396] w-full max-w-[573px] lg:order-1 lg:mx-0 lg:aspect-auto lg:max-w-none lg:h-[340px]">
            <Image
              src={MerchantComplianceShield}
              alt="A shield with a check mark inside nested hexagons"
              fill
              placeholder="blur"
              sizes="(max-width: 1023px) min(100vw, 732px), 50vw"
              className="object-contain object-center"
            />
          </div>
        </motion.div>
      </div>
    </section>
  );
}
