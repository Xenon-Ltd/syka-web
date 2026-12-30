"use client";

import Image from "next/image";
import { type ReactNode, useCallback, useRef } from "react";
import { motion } from "framer-motion";
import { EASE_OUT } from "@/lib/animation";
import { supportedCountryCodes } from "@/lib/countries";
import { cn } from "@/lib/utils";
import type { HalftoneDots } from "./globe-math";
import type { HalftoneTone } from "./halftone-globe-scene";
import { fetchGlobeData, type GlobeSource, type StartGlobe, useGlobe } from "./use-globe";

// The still dome in two colours: white dots for navy heroes, blue for light ones.
const IMAGE: Record<HalftoneTone, string> = {
  white: "/business/hero-halftone-globe.png",
  blue: "/home/halftone-globe.png",
};

type Loaded = { createScene: typeof import("./halftone-globe-scene").createHalftoneScene; data: HalftoneDots };

const SOURCE: GlobeSource<Loaded> = {
  async load() {
    const [{ createHalftoneScene }, data] = await Promise.all([
      import("./halftone-globe-scene"),
      fetchGlobeData<HalftoneDots>("/globe/halftone.json"),
    ]);
    return { createScene: createHalftoneScene, data };
  },
};

type HalftoneGlobeProps = {
  tone: HalftoneTone;
  isInView?: boolean;
  /** Fade the dome out before the bottom of its box. */
  fade?: boolean;
  /** Sets the position, and the size where a page needs its own. */
  className?: string;
  /** Content placed on the globe, such as a card. */
  children?: ReactNode;
};

/**
 * The halftone globe behind the Home, Business, Merchant and Personal heroes
 * (Figma node 9321:10127). It spins slowly, with the supported countries lit
 * up. The dome starts 28.5% below the top of its box. A still image shows until
 * the globe is ready, or instead of it. Between pages the globe keeps spinning
 * from where it was.
 */
export default function HalftoneGlobe({ tone, isInView = true, fade = true, className, children }: HalftoneGlobeProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const start = useCallback<StartGlobe<Loaded>>(
    (container, { createScene, data }, callbacks) =>
      createScene(container, data, { tone, fade, highlighted: supportedCountryCodes, ...callbacks }),
    [tone, fade],
  );
  const { ready, continued } = useGlobe(containerRef, SOURCE, start);

  return (
    <div
      className={cn(
        "pointer-events-none left-1/2 -z-10 aspect-[1688/564] w-[max(1170px,150vw)] -translate-x-1/2 lg:w-[1688px]",
        className,
      )}
    >
      <motion.div
        aria-hidden
        // The dome rises on the first page of a visit only; on later pages it is already there.
        initial={continued ? false : { transform: "translateY(24px)" }}
        animate={isInView ? { transform: "translateY(0px)" } : {}}
        transition={{ duration: 0.6, ease: EASE_OUT, delay: 0.25 }}
        className="absolute inset-0"
      >
        {/* The spinning globe fades its own dots; a mask over a moving canvas costs more. */}
        <div
          className={cn(
            "absolute inset-0 transition-opacity duration-700 ease-out",
            fade && "[mask-image:linear-gradient(to_bottom,black_53.4%,transparent_96%)]",
            ready && "opacity-0",
          )}
        >
          <Image
            src={IMAGE[tone]}
            alt=""
            fill
            priority
            sizes="(max-width: 780px) 1170px, (max-width: 1023px) 150vw, 1688px"
            className="object-cover"
          />
        </div>
        <div
          ref={containerRef}
          className={cn("absolute inset-0 opacity-0 transition-opacity duration-700 ease-out", ready && "opacity-100")}
        />
      </motion.div>
      {children}
    </div>
  );
}
