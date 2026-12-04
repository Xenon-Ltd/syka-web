import type { Metadata } from "next";
import { ROUTES } from "@/lib/site-links";
import CompaniesMarquee from "@/components/business/companies-marquee";
import CountriesSupported from "@/components/countries-supported";
import FrequentlyAskedQuestions from "@/components/frequently-asked-questions";
import MarketingCTA from "@/components/marketing-cta";
import MerchantBridge from "@/components/merchant-landing/bridge";
import MerchantHero from "@/components/merchant-landing/hero";
import MerchantHowMoneyMoves from "@/components/merchant-landing/how-money-moves";
import MerchantInstitutions from "@/components/merchant-landing/institutions";
import MerchantWhyNow from "@/components/merchant-landing/why-now";
import { businessStyles } from "@/lib/business-styles";

export const metadata: Metadata = {
  title: "Cross-border payment rails for African institutions",
  description:
    "Rural banks, microfinance institutions and credit unions send and receive payments within Africa and worldwide, under their own brand.",
  alternates: { canonical: ROUTES.merchant },
};

export default function MerchantPage() {
  return (
    <main className="marketing-page merchant-page">
      {/* Figma stacks these bands with no gap; the page gap starts after them. */}
      <div className="flex flex-col">
        <MerchantHero />
        <div className="flex justify-center px-5 pt-4 sm:px-6 lg:pt-[77px]">
          <CompaniesMarquee />
        </div>
        <MerchantBridge />
        <MerchantHowMoneyMoves />
        <MerchantInstitutions />
        <MerchantWhyNow />
      </div>
      <CountriesSupported variant="business" headingClassName={businessStyles.sectionHeading} />
      <MarketingCTA />
      <FrequentlyAskedQuestions variant="business" appearance="product" />
    </main>
  );
}
