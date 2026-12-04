import { Reveal } from "@/components/dropdown-pages/shared";
import { institutions } from "./content";
import InstitutionCard from "./institution-card";

/** Figma node 9034:10127. */
export default function MerchantInstitutions() {
  return (
    <section aria-labelledby="merchant-institutions-heading" className="mx-auto w-full max-w-[1268px] px-5 pt-12 pb-16 sm:px-6 lg:pt-[62px] lg:pb-[100px]">
      <Reveal>
        <h2
          id="merchant-institutions-heading"
          className="max-w-[430px] text-3xl leading-tight font-semibold text-[#1C1C1C] md:text-[36px] lg:text-[40px] lg:leading-[52px]"
        >
          {institutions.heading}
        </h2>
      </Reveal>
      <Reveal className="mt-10">
        <ul className="grid gap-6 md:grid-cols-3 md:gap-[31px]">
          {institutions.items.map((institution) => (
            <li key={institution.title}>
              <InstitutionCard institution={institution} />
            </li>
          ))}
        </ul>
      </Reveal>
    </section>
  );
}
