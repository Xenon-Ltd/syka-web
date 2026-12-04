import { Reveal } from "@/components/dropdown-pages/shared";
import { whyNow } from "./content";

/** Figma node 8984:9494. */
export default function MerchantWhyNow() {
  return (
    <section aria-labelledby="merchant-why-now-heading" className="bg-[#25205C]">
      <div className="mx-auto max-w-[1268px] px-5 py-16 sm:px-6 lg:pt-[100px] lg:pb-[100px]">
        <Reveal className="flex flex-col gap-6 lg:flex-row lg:items-start lg:justify-between">
          <h2 id="merchant-why-now-heading" className="max-w-[608px] text-3xl leading-tight font-semibold md:text-[36px] lg:text-[40px] lg:leading-[52px]">
            <span className="block text-white">{whyNow.heading}</span>
            <span className="block text-[#29AAE1]">{whyNow.accent}</span>
          </h2>
          <p className="max-w-[440px] text-base leading-[25.6px] text-[#C2C2C2]">{whyNow.description}</p>
        </Reveal>

        <Reveal className="mt-10 lg:mt-[50px]">
          <ul className="grid gap-6 md:grid-cols-2">
            {whyNow.cards.map(({ title, text, Icon }) => (
              <li key={title} className="relative min-h-[300px] overflow-hidden rounded-[24px] bg-[#312C69] p-6 lg:min-h-[376px]">
                {/* Runs into the lower right corner; the card's rounded edge crops it. Drawn first, so the text paints over it on narrow cards. */}
                <Icon
                  aria-hidden
                  className="absolute -right-6 -bottom-6 size-36 text-[#29AAE1] lg:-right-8 lg:-bottom-8 lg:size-52"
                  strokeWidth={1.25}
                />
                <h3 className="relative text-2xl leading-tight font-bold text-[#29AAE1] lg:text-[32px]">{title}</h3>
                <p className="relative mt-2 max-w-[336px] text-base leading-6 text-white/88">{text}</p>
              </li>
            ))}
          </ul>
        </Reveal>
      </div>
    </section>
  );
}
