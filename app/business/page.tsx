import type { Metadata } from "next";
import { getFxRates } from "@/lib/fx-rates";
import { ROUTES } from "@/lib/site-links";
import BusinessHeroSolutions from "@/components/business/business-hero-solutions";
import BusinessPlatform from "@/components/business/business-platform";
import HowToPay from "@/components/business/how-to-pay";
import TradeUseCases from "@/components/business/trade-use-cases";
import CountriesSupported from "@/components/countries-supported";
import {
  DEVELOPER_COMPONENTS,
  parseDeveloperSlug,
} from "@/components/dropdown-pages/developer-config";
import {
  parseProductSlug,
  PRODUCT_COMPONENTS,
} from "@/components/dropdown-pages/product-config";
import FrequentlyAskedQuestions from "@/components/frequently-asked-questions";
import MarketingCTA from "@/components/marketing-cta";
import { VARIANT_CONTENT } from "@/components/business/variants";
import Header from "@/components/layout/header";
import { businessStyles } from "@/lib/business-styles";
import { developerCanonical, developerPageMetadata, metadataForPage, productCanonical, productPageMetadata } from "@/lib/page-metadata";

type BusinessPageProps = {
  searchParams?: Promise<{
    developer?: string | string[];
    product?: string | string[];
  }>;
};

export default async function BusinessPage({ searchParams }: BusinessPageProps) {
  const resolvedSearchParams = await searchParams;
  const selectedProduct = parseProductSlug(resolvedSearchParams?.product);
  const selectedDeveloper = parseDeveloperSlug(resolvedSearchParams?.developer);
  const SelectedProductComponent = selectedProduct
    ? PRODUCT_COMPONENTS[selectedProduct]
    : null;
  const SelectedDeveloperComponent = selectedDeveloper
    ? DEVELOPER_COMPONENTS[selectedDeveloper]
    : null;
  // The landing page's hero renders a dark header; these views keep the light one.
  if (SelectedProductComponent) {
    const fxRates = selectedProduct === "remittance" ? await getFxRates() : null;
    return (
      <>
        <Header />
        <main className={`marketing-page product-page product-${selectedProduct}`}><SelectedProductComponent fxRates={fxRates} /></main>
      </>
    );
  }

  if (SelectedDeveloperComponent) {
    return (
      <>
        <Header />
        <main className="marketing-page developer-page"><SelectedDeveloperComponent /></main>
      </>
    );
  }

  return (
    <main className="marketing-page business-page">
      <BusinessHeroSolutions variant="business" />
      <BusinessPlatform />
      <HowToPay />
      <TradeUseCases />
      <CountriesSupported variant="business" headingClassName={businessStyles.sectionHeading} />
      <MarketingCTA variant="business" heading={VARIANT_CONTENT.business.ctaHeading} />
      <FrequentlyAskedQuestions variant="business" items={VARIANT_CONTENT.business.faq} appearance="product" />
    </main>
  );
}

export async function generateMetadata({ searchParams }: BusinessPageProps): Promise<Metadata> {
  const resolvedSearchParams = await searchParams;
  const selectedProduct = parseProductSlug(resolvedSearchParams?.product);
  const selectedDeveloper = parseDeveloperSlug(resolvedSearchParams?.developer);
  if (selectedProduct) return metadataForPage(productPageMetadata[selectedProduct], productCanonical(selectedProduct));
  if (selectedDeveloper) return metadataForPage(developerPageMetadata[selectedDeveloper], developerCanonical(selectedDeveloper));

  return {
    title: "Business payment infrastructure",
    description: "Give your institution the infrastructure to move money, manage treasury, and serve customers globally.",
    alternates: { canonical: ROUTES.business },
  };
}
