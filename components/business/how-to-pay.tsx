"use client";

import { useRef } from "react";
import Image from "next/image";
import { motion, useInView } from "framer-motion";
import {
  AddInvoiceIcon,
  ClipboardListIcon,
  DocumentValidationIcon,
  NoteIcon,
  WalletIcon,
} from "@/assets/icons/business";
import { IN_VIEW_OPTS, fadeUp, staggerContainer } from "@/lib/animation";
import { businessStyles } from "@/lib/business-styles";
import { LINKS } from "@/lib/site-links";
import { cn } from "@/lib/utils";
import BusinessAction from "./business-action";

const STEPS = [
  { icon: DocumentValidationIcon, title: "Sign up and verify", body: "Upload registration docs and owner details. Most reviews take up to 2 business days." },
  { icon: AddInvoiceIcon, title: "Add who you're paying", body: "Enter your supplier's details or upload their invoice." },
  { icon: ClipboardListIcon, title: "See the full cost first", body: "The fee, the exchange rate and exactly what your supplier will receive." },
  { icon: WalletIcon, title: "Fund the payment", body: "By bank transfer or mobile money in your local currency." },
  { icon: NoteIcon, title: "Track it to delivery", body: "Follow every step and get confirmation when it arrives." },
];

/** "How to pay your suppliers": five numbered steps on a deep purple band. */
export default function HowToPay() {
  const ref = useRef(null);
  const isInView = useInView(ref, IN_VIEW_OPTS);

  return (
    <section ref={ref} className="bg-xenon-primary px-5 sm:px-6">
      <motion.div
        variants={staggerContainer}
        initial="hidden"
        animate={isInView ? "visible" : "hidden"}
        className="mx-auto flex max-w-[1220px] flex-col items-center py-[77px] text-white md:py-[102px] lg:py-[176px]"
      >
        <motion.h2 variants={fadeUp} className="text-center text-3xl font-bold capitalize leading-tight md:text-[40px] md:leading-[52px]">
          How to pay your suppliers
        </motion.h2>
        <motion.p variants={fadeUp} className="mt-6 max-w-[536px] text-center text-lg leading-7 md:text-xl md:leading-[28.8px]">
          Pay your suppliers with Syka in five steps, from verifying your business to confirming delivery.
        </motion.p>

        <ol className="mt-[54px] grid w-full gap-x-5 gap-y-10 sm:grid-cols-2 lg:grid-cols-5">
          {STEPS.map(({ icon, title, body }, index) => (
            <motion.li key={title} variants={fadeUp} className="max-w-[228px] pr-4">
              <div className="flex items-center gap-4">
                <span className="flex size-[62px] shrink-0 items-center justify-center rounded-full bg-xenon-brand">
                  <Image src={icon} alt="" aria-hidden width={32} height={32} />
                </span>
                <span className="text-lg font-bold text-xenon-brand" aria-hidden>
                  {String(index + 1).padStart(2, "0")}
                </span>
              </div>
              <h3 className="mt-6 text-xl font-bold leading-[31.2px]">{title}</h3>
              <p className="mt-4 text-[17px] leading-[26.35px]">{body}</p>
            </motion.li>
          ))}
        </ol>

        <motion.div variants={fadeUp} className="mt-12">
          <BusinessAction link={LINKS.businessSignup} className={cn(businessStyles.button, "bg-xenon-brand font-normal text-white hover:bg-xenon-600")}>
            Open a business account
          </BusinessAction>
        </motion.div>
      </motion.div>
    </section>
  );
}
