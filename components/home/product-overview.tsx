import Image from "next/image";
import BusinessAction from "@/components/business/business-action";
import { Reveal } from "@/components/dropdown-pages/shared";
import { businessStyles } from "@/lib/business-styles";
import { cn } from "@/lib/utils";
import { type Capability, productOverview } from "./content";

const card = "overflow-hidden rounded-2xl bg-[#F7F7F7] p-6";
const cardTitle = "text-2xl leading-tight font-semibold text-[#25205C] lg:text-[32px] lg:leading-[39px]";
const cardText = "mt-2 text-lg leading-6 text-[#8893A4] lg:text-[20px] lg:leading-6";

function CapabilityCard({ capability, className, sizes }: { capability: Capability; className?: string; sizes: string }) {
  const { title, text, image } = capability;
  return (
    <li className={cn(card, "flex flex-col gap-6", className)}>
      <div>
        <h3 className={cardTitle}>{title}</h3>
        <p className={cn(cardText, "max-w-[438px]")}>{text}</p>
      </div>
      <Image src={image.src} alt={image.alt} width={image.width} height={image.height} sizes={sizes} className="mt-auto h-auto w-full" />
    </li>
  );
}

/** Figma node 9173:10908. */
export default function HomeProductOverview() {
  const { headingLines, description, action, featured, tools, compliance } = productOverview;
  return (
    <section id="platform" aria-labelledby="home-platform-heading" className="mx-auto w-full max-w-[1268px] scroll-mt-8 px-5 sm:px-6">
      <Reveal className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
        <div className="max-w-[929px]">
          <h2 id="home-platform-heading" className="text-3xl leading-tight font-semibold tracking-[-0.065em] text-[#22204E] md:text-[40px] md:leading-[56px]">
            {headingLines[0]}
            <br />
            {headingLines[1]}
          </h2>
          <p className="mt-4 max-w-[572px] text-lg leading-[29px] text-[#485674] lg:text-[20px] lg:leading-[28.8px]">{description}</p>
        </div>
        <BusinessAction link={action.link} className={cn(businessStyles.button, "w-fit shrink-0 bg-[#1377BC] text-white hover:bg-[#0F67A3]")}>
          {action.label}
        </BusinessAction>
      </Reveal>

      <Reveal className="mt-10 lg:mt-10">
        <ul className="grid gap-4 md:grid-cols-2">
          {featured.map((capability) => (
            <CapabilityCard key={capability.title} capability={capability} sizes="(min-width: 1024px) 520px, 90vw" />
          ))}
        </ul>
        <ul className="mt-4 grid gap-4 md:grid-cols-3">
          {tools.map((capability) => (
            <CapabilityCard key={capability.title} capability={capability} sizes="(min-width: 1024px) 340px, (min-width: 768px) 30vw, 90vw" />
          ))}
        </ul>
        <div className={cn(card, "relative isolate mt-4 flex min-h-[250px] items-center p-6 lg:px-6 lg:py-[76px]")}>
          <div className="relative z-10 max-w-[402px]">
            <h3 className={cardTitle}>{compliance.title}</h3>
            <p className={cn(cardText, "max-w-[402px]")}>{compliance.text}</p>
          </div>
          {/* Fades the graphic's left edge into the card, so the crop shows no seam. */}
          <Image
            src={compliance.image}
            alt=""
            aria-hidden
            width={512}
            height={250}
            sizes="512px"
            className="pointer-events-none absolute inset-y-0 right-0 -z-10 hidden h-full w-auto [mask-image:linear-gradient(to_right,transparent,black_20%)] md:block"
          />
        </div>
      </Reveal>
    </section>
  );
}
