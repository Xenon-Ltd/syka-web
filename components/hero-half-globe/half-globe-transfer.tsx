"use client";

import { motion } from "framer-motion";
import { ArrowLeftRight } from "lucide-react";
import Image from "next/image";
import { GB, GH } from "@/assets/icons/countries";
import { EASE_OUT } from "@/lib/animation";
import { cn } from "@/lib/utils";
import TransferCard from "./transfer-card";

// An illustration of one transfer, not live data. No exchange rate is shown on purpose.
const SENDER = {
  flag: GH,
  country: "Ghana",
  name: "Ama K.",
  place: "Accra, Ghana",
  amountLabel: "You send",
  amount: "GHS 5,000.00",
  methodsLabel: "Pays with",
  methods: ["Mobile money", "Bank"],
  tone: "navy",
} as const;

const RECEIVER = {
  flag: GB,
  country: "United Kingdom",
  name: "Daniel O.",
  place: "London, UK",
  amountLabel: "They receive",
  amount: "GBP 300.00",
  methodsLabel: "Paid by",
  methods: ["Bank transfer"],
  tone: "sky",
  status: "Received",
} as const;

// Rise only, no fade: the cards are on the first screen and must show without JavaScript.
const rise = (delay: number) => ({
  initial: { transform: "translateY(24px)" },
  animate: { transform: "translateY(0px)" },
  transition: { duration: 0.6, ease: EASE_OUT, delay },
});

/**
 * Two example transfer cards in front of a dotted half globe.
 * The globe is a static SVG built by scripts/build-half-globe.mjs.
 */
export default function HalfGlobeTransfer({ className }: { className?: string }) {
  return (
    <figure className={cn("relative isolate w-full", className)}>
      <div
        aria-hidden
        className="pointer-events-none absolute bottom-0 left-1/2 -z-10 flex w-screen -translate-x-1/2 justify-center overflow-hidden [mask-image:linear-gradient(to_bottom,black_70%,transparent)]"
      >
        <Image
          src="/personal/half-globe.svg"
          alt=""
          width={1600}
          height={600}
          loading="eager"
          unoptimized
          className="h-auto w-[760px] max-w-none sm:w-[1000px] lg:w-[1300px] xl:w-[1440px]"
        />
      </div>

      <div className="flex flex-col items-center gap-4 px-2 pt-16 pb-14 sm:flex-row sm:items-center sm:justify-center sm:gap-6 sm:pt-24 sm:pb-20 lg:gap-10 lg:pt-28 lg:pb-24">
        <motion.div {...rise(0.35)} className="flex w-full justify-center sm:w-auto">
          <TransferCard {...SENDER} />
        </motion.div>

        <motion.div
          {...rise(0.45)}
          className="flex size-14 shrink-0 rotate-90 items-center justify-center bg-xenon-brand text-white [clip-path:polygon(25%_6%,75%_6%,100%_50%,75%_94%,25%_94%,0%_50%)] sm:rotate-0"
        >
          <ArrowLeftRight aria-hidden className="size-6" />
        </motion.div>

        <motion.div {...rise(0.55)} className="flex w-full justify-center sm:w-auto">
          <TransferCard {...RECEIVER} />
        </motion.div>
      </div>

      <figcaption className="sr-only">
        Example transfer: Ama K. in Accra, Ghana sends GHS 5,000.00 by mobile money or bank. Daniel O. in London, UK receives GBP 300.00 by bank transfer.
      </figcaption>
    </figure>
  );
}
