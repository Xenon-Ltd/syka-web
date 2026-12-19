import type { Metadata } from "next";
import BusinessHeroSolutions from "@/components/business/business-hero-solutions";
import PlatformShowcase from "@/components/business/platform-showcase";
import PricingComparison from "@/components/business/pricing-comparison";
import { VARIANT_CONTENT } from "@/components/business/variants";
import CountriesSupported from "@/components/countries-supported";
import FrequentlyAskedQuestions from "@/components/frequently-asked-questions";
import MarketingCTA from "@/components/marketing-cta";
import { businessStyles } from "@/lib/business-styles";
import { ROUTES } from "@/lib/site-links";

export const metadata: Metadata = {
  title: "Payment infrastructure for African institutions",
  description:
    "Trusted by financial institutions across Africa and the Caribbean. Built on stablecoin rails, with enterprise-grade compliance.",
  alternates: { canonical: ROUTES.merchant },
};

export default function MerchantPage() {
  const { ctaHeading, faq } = VARIANT_CONTENT.merchant;
  return (
    <main className="marketing-page business-page">
      <BusinessHeroSolutions variant="merchant" />
      <PlatformShowcase />
      <PricingComparison />
      <CountriesSupported variant="business" headingClassName={businessStyles.sectionHeading} />
      <MarketingCTA variant="business" heading={ctaHeading} />
      <FrequentlyAskedQuestions variant="business" items={faq} appearance="product" />
    </main>
  );
}
