"use client";

import Image from "next/image";
import type { ReactNode } from "react";
import { motion } from "framer-motion";
import { EASE_OUT } from "@/lib/animation";
import { cn } from "@/lib/utils";

// The same dome in two colours: white dots for navy heroes, blue for white ones.
const IMAGE = {
  white: "/business/hero-halftone-globe.png",
  blue: "/home/halftone-globe.png",
};

type HalftoneGlobeProps = {
  tone: keyof typeof IMAGE;
  isInView?: boolean;
  /** Sets the position; the size is the same on every page. */
  className?: string;
  /** Content placed on the globe, such as a card. */
  children?: ReactNode;
};

/**
 * The halftone globe behind the Business, Merchant and Personal heroes (Figma
 * node 9321:10127). The dome starts 28.5% below the top of its box, and it
 * fades out before the bottom.
 */
export default function HalftoneGlobe({ tone, isInView = true, className, children }: HalftoneGlobeProps) {
  return (
    <div
      className={cn(
        "pointer-events-none left-1/2 -z-10 aspect-[1688/564] w-[max(1170px,150vw)] -translate-x-1/2 lg:w-[1688px]",
        className,
      )}
    >
      <motion.div
        aria-hidden
        initial={{ transform: "translateY(24px)" }}
        animate={isInView ? { transform: "translateY(0px)" } : {}}
        transition={{ duration: 0.6, ease: EASE_OUT, delay: 0.25 }}
        className="absolute inset-0 [mask-image:linear-gradient(to_bottom,black_53.4%,transparent_96%)]"
      >
        <Image
          src={IMAGE[tone]}
          alt=""
          fill
          priority
          sizes="(max-width: 780px) 1170px, (max-width: 1023px) 150vw, 1688px"
          className="object-cover"
        />
      </motion.div>
      {children}
    </div>
  );
}
