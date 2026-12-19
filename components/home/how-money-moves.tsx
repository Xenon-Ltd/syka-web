import Image from "next/image";
import BusinessAction from "@/components/business/business-action";
import { Reveal } from "@/components/dropdown-pages/shared";
import { businessStyles } from "@/lib/business-styles";
import { cn } from "@/lib/utils";
import { howMoneyMoves } from "./content";

/** Figma node 8984:9491. The hero's "See how it works" link scrolls here. */
export default function HomeHowMoneyMoves() {
  return (
    <section id="how-it-works" aria-labelledby="home-how-heading" className="scroll-mt-8 bg-[#FCFBF1]">
      <div className="mx-auto max-w-[1268px] px-5 py-16 sm:px-6 lg:pt-[118px] lg:pb-[92px]">
        <Reveal className="mx-auto max-w-[1120px] text-center">
          <h2 id="home-how-heading" className="text-3xl leading-tight font-bold text-[#3D4756] md:text-[36px] lg:text-[40px] lg:leading-[52px]">
            {howMoneyMoves.heading}
          </h2>
          <p className="mx-auto mt-6 max-w-[536px] text-lg leading-[1.45] text-[#6A7280] lg:text-[20px] lg:leading-[28.8px]">
            {howMoneyMoves.description}
          </p>
        </Reveal>

        <Reveal className="mt-12 lg:mt-[54px]">
          <ol className="grid gap-10 sm:grid-cols-2 lg:grid-cols-5 lg:gap-5">
            {howMoneyMoves.steps.map((step) => (
              <li key={step.number} className="lg:max-w-[228px]">
                <div aria-hidden className="flex items-center gap-4">
                  <span className="flex size-[62px] shrink-0 items-center justify-center rounded-full bg-[#1377BC]">
                    <Image src={step.icon} alt="" width={32} height={32} />
                  </span>
                  <span className="text-lg leading-[44.8px] font-bold text-[#1377BC]">{step.number}</span>
                </div>
                <h3 className="mt-1.5 text-[20px] leading-[31.2px] font-bold text-[#3D4756]">{step.title}</h3>
                <p className="mt-4 max-w-[212px] text-[17px] leading-[26.35px] text-[#59647B]">{step.text}</p>
              </li>
            ))}
          </ol>
        </Reveal>

        <Reveal className="mt-12 flex justify-center lg:mt-[54px]">
          <BusinessAction link={howMoneyMoves.action.link} className={cn(businessStyles.button, "bg-[#1377BC] text-white hover:bg-[#0F67A3]")}>
            {howMoneyMoves.action.label}
          </BusinessAction>
        </Reveal>
      </div>
    </section>
  );
}
