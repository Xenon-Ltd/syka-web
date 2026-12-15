"use client";

import Image from "next/image";
import { motion } from "framer-motion";
import { EASE_OUT, fadeUp, staggerContainer } from "@/lib/animation";
import { LINKS } from "@/lib/site-links";
import { cn } from "@/lib/utils";
import { businessStyles } from "@/lib/business-styles";
import BusinessAction from "./business-action";

/** The Business page's Solutions block: copy on the left, photo on the right. The parent owns the background. */
export default function BusinessSolutions({ isInView }: { isInView: boolean }) {
  return (
    <div className="mx-auto grid max-w-[1232px] items-center gap-10 lg:grid-cols-[628px_603px] lg:gap-0">
      <motion.div
        variants={staggerContainer}
        initial="hidden"
        animate={isInView ? "visible" : "hidden"}
        className="text-white"
      >
        <motion.p variants={fadeUp} className="text-lg font-semibold text-[#fcfcfc]">
          SOLUTIONS
        </motion.p>
        <motion.h2
          variants={fadeUp}
          className="mt-4 text-3xl font-bold capitalize leading-tight text-[#fdfdfd] md:text-[40px] md:leading-[56px]"
        >
          Your business is <span className="text-xenon-sky">global</span>. Your payments shouldn&apos;t hold it back.
        </motion.h2>
        <motion.p variants={fadeUp} className="mt-6 max-w-[518px] text-xl leading-6 text-[#fcfcfc]">
          Pay suppliers and partners in China, the UAE, the UK, Europe, North America and Africa. Pay in your currency;
          they get theirs. Share account details in USD, GBP or EUR, or send an invoice with a payment link.
        </motion.p>
        <motion.div variants={fadeUp} className="relative mt-6 inline-flex">
          {/* Soft glow under the button, from the design. */}
          <span aria-hidden className="absolute inset-x-3 top-3 -bottom-1.5 rounded-lg bg-[rgba(19,119,188,0.4)] blur-[20px]" />
          <BusinessAction link={LINKS.businessSignup} className={cn(businessStyles.button, "relative bg-xenon-brand text-white hover:bg-xenon-600")}>
            Open a business account
          </BusinessAction>
        </motion.div>
      </motion.div>

      <motion.div
        initial={{ opacity: 0, transform: "translateY(28px)" }}
        animate={isInView ? { opacity: 1, transform: "translateY(0px)" } : {}}
        transition={{ duration: 0.6, ease: EASE_OUT, delay: 0.2 }}
        className="relative aspect-[603/480] w-full overflow-hidden rounded-2xl lg:h-[480px]"
      >
        <Image
          src="/business/solutions-photo.jpg"
          alt="Two business partners reviewing a payment on a phone"
          fill
          sizes="(max-width: 1023px) 100vw, 603px"
          className="object-cover object-left"
        />
      </motion.div>
    </div>
  );
}
