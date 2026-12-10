import type { Metadata } from "next";
import CompaniesMarquee from "@/components/business/companies-marquee";
import CountriesSupported from "@/components/countries-supported";
import FrequentlyAskedQuestions from "@/components/frequently-asked-questions";
import MarketingCTA from "@/components/marketing-cta";
import HomeBridge from "@/components/home/bridge";
import HomeHero from "@/components/home/hero";
import HomeHowMoneyMoves from "@/components/home/how-money-moves";
import HomeInstitutions from "@/components/home/institutions";
import HomeProductOverview from "@/components/home/product-overview";
import { businessStyles } from "@/lib/business-styles";
import { ROUTES } from "@/lib/site-links";

export const metadata: Metadata = {
  title: "Cross-border payment rails for African institutions",
  description:
    "Rural banks, microfinance institutions and credit unions send and receive payments within Africa and worldwide, under their own brand.",
  alternates: { canonical: ROUTES.home },
};

export default function HomePage() {
  return (
    <main className="marketing-page home-page">
      {/* Figma stacks these bands with no gap; the page gap starts after them. */}
      <div className="flex flex-col">
        <HomeHero />
        <div className="flex justify-center px-5 pt-4 sm:px-6 lg:pt-[77px]">
          <CompaniesMarquee />
        </div>
        <HomeBridge />
      </div>
      <HomeProductOverview />
      <div className="flex flex-col">
        <HomeHowMoneyMoves />
        <HomeInstitutions />
      </div>
      <CountriesSupported variant="business" headingClassName={businessStyles.sectionHeading} />
      <MarketingCTA />
      <FrequentlyAskedQuestions variant="business" appearance="product" />
    </main>
  );
}
