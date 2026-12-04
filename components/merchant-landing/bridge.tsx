import Image from "next/image";
import { Reveal } from "@/components/dropdown-pages/shared";
import { bridge } from "./content";

/** Figma node 8984:9490. */
export default function MerchantBridge() {
  return (
    <section aria-labelledby="merchant-bridge-heading" className="mx-auto w-full max-w-[1268px] px-5 py-16 sm:px-6 lg:py-[90px]">
      <Reveal className="flex flex-col gap-10 lg:flex-row lg:items-center lg:justify-between lg:gap-16">
        <div className="flex max-w-[458px] flex-col gap-6">
          <h2 id="merchant-bridge-heading" className="text-3xl leading-tight font-semibold text-[#1F1A0B] md:text-[36px] lg:text-[40px] lg:leading-[52px]">
            {bridge.heading}
          </h2>
          <p className="text-lg leading-[1.45] text-black lg:text-[20px] lg:leading-[28.8px]">{bridge.description}</p>
        </div>
        <div className="relative aspect-[600/560] w-full overflow-hidden rounded-[24px] lg:w-[600px] lg:shrink-0 lg:rounded-[32px]">
          <Image
            src={bridge.image.src}
            alt="The columned front of a bank building, with steps up to three arched doors"
            fill
            sizes="(min-width: 1024px) 600px, 100vw"
            className="object-cover"
          />
        </div>
      </Reveal>
    </section>
  );
}
