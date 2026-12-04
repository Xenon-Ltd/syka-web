"use client";

import type { ReactNode } from "react";
import { useRef } from "react";
import { motion, useInView } from "framer-motion";
import BusinessAction from "@/components/business/business-action";
import { staggerContainer, IN_VIEW_OPTS, EASE_OUT, riseIn } from "@/lib/animation";
import type { SiteLink } from "@/lib/site-links";
import { CONTENT, CTA_BUTTON_CLASS, ProductCTA } from "./shared";

type ProductHeroShellProps = {
  eyebrow: string;
  title: string;
  description: string;
  ctaLabel: string;
  /** Where the button goes. Without it, the button is the sign-up for the current side. */
  ctaLink?: SiteLink;
  children: ReactNode;
  variant?: "standard" | "cream";
};

export default function ProductHeroShell({
  eyebrow,
  title,
  description,
  ctaLabel,
  ctaLink,
  children,
  variant = "standard",
}: ProductHeroShellProps) {
  const ref = useRef(null);
  const isInView = useInView(ref, IN_VIEW_OPTS);

  return (
    <section
      ref={ref}
      className={`product-hero ${variant === "cream" ? "product-hero-cream" : ""}`}
    >
      <div className={`${CONTENT} product-hero-inner`}>
        {/* Text — staggered fade up */}
        <motion.div
          variants={staggerContainer}
          initial="hidden"
          animate={isInView ? "visible" : "hidden"}
          className="product-hero-copy"
        >
          <motion.p
            variants={riseIn}
            className="text-[#8893A4]"
          >
            {eyebrow}
          </motion.p>
          <motion.h1
            variants={riseIn}
            className="text-xenon-gray"
          >
            {title}
          </motion.h1>
          <motion.p
            variants={riseIn}
            className="product-hero-description"
          >
            {description}
          </motion.p>
          <motion.div variants={riseIn}>
            {ctaLink ? (
              <BusinessAction link={ctaLink} className={CTA_BUTTON_CLASS}>{ctaLabel}</BusinessAction>
            ) : (
              <ProductCTA>{ctaLabel}</ProductCTA>
            )}
          </motion.div>
        </motion.div>

        {/* Right slot (Lottie / image) — slides in from right */}
        <motion.div
          initial={{ transform: "translateX(28px)" }}
          animate={isInView ? { transform: "translateX(0px)" } : {}}
          transition={{ duration: 0.6, ease: EASE_OUT, delay: 0.15 }}
          className="product-hero-visual"
        >
          {children}
        </motion.div>
      </div>
    </section>
  );
}
