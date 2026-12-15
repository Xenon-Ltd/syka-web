"use client";

import { useRef } from "react";
import Image from "next/image";
import { motion, useInView } from "framer-motion";
import { EASE_OUT, IN_VIEW_OPTS } from "@/lib/animation";
import { cn } from "@/lib/utils";

const CARDS = [
  { title: "Importers and traders", src: "/business/trade-importers.jpg", alt: "Two warehouse workers checking stock on a laptop", align: "lg:self-center", image: "object-bottom", fade: "from-black/50 from-[21.8%] to-[#666]/0 to-[63.5%]" },
  { title: "Exporters and agencies", src: "/business/trade-exporters.jpg", alt: "Two business partners shaking hands in front of a world map", align: "lg:self-end", image: "object-center", fade: "from-black/50 from-[14.4%] to-[#666]/0 to-[67.5%]" },
  { title: "Growing SMEs", src: "/business/trade-smes.jpg", alt: "A smiling business owner at his desk", align: "lg:self-center", image: "object-center -scale-x-100", fade: "from-black/50 to-[#666]/0 to-[68%]" },
];

/** "Built for how African businesses trade": three staggered photo cards. */
export default function TradeUseCases() {
  const ref = useRef(null);
  const isInView = useInView(ref, IN_VIEW_OPTS);

  return (
    <section ref={ref} className="mx-auto w-full max-w-[1268px] px-5 sm:px-6">
      <h2 className="max-w-[392px] text-3xl font-bold capitalize leading-tight text-xenon-gray md:text-[40px] md:leading-[52px]">
        Built for how African <span className="text-xenon-brand">businesses</span> trade
      </h2>

      <ul className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
        {CARDS.map(({ title, src, alt, align, image, fade }, index) => (
          <motion.li
            key={title}
            initial={{ opacity: 0, transform: "translateY(28px)" }}
            animate={isInView ? { opacity: 1, transform: "translateY(0px)" } : {}}
            transition={{ duration: 0.5, ease: EASE_OUT, delay: index * 0.08 }}
            className="flex lg:h-[580px]"
          >
            <div className={cn("relative h-[420px] w-full overflow-hidden rounded-[32px] lg:h-[471px]", align)}>
              <Image src={src} alt={alt} fill sizes="(max-width: 639px) 100vw, (max-width: 1023px) 50vw, 390px" className={cn("object-cover", image)} />
              <div aria-hidden className={cn("absolute inset-0 bg-gradient-to-b", fade)} />
              <h3 className="absolute top-8 left-8 w-[297px] max-w-[calc(100%-4rem)] text-[32px] font-bold leading-[44.8px] text-white">{title}</h3>
            </div>
          </motion.li>
        ))}
      </ul>
    </section>
  );
}
