import type { Metadata } from "next";
import BuiltOnStability from "@/components/built-on-stability";
import CountriesSupported from "@/components/countries-supported";
import {
  DEVELOPER_COMPONENTS,
  parseDeveloperSlug,
} from "@/components/dropdown-pages/developer-config";
import {
  parseProductSlug,
  PRODUCT_COMPONENTS,
} from "@/components/dropdown-pages/product-config";
import EndToEndSecurity from "@/components/end-to-end-security";
import GetAPersonalAccount from "@/components/get-a-personal";
import Hero from "@/components/hero";
import MoreThanTransfers from "@/components/more-than-transfers";
import SocialProof from "@/components/social-proof";
import SolutionsThatFit from "@/components/solutions-that-fit";
import TuitionPayments from "@/components/tuition-payments";
import MarketingCTA from "@/components/marketing-cta";
import FrequentlyAskedQuestions from "@/components/frequently-asked-questions";
import { getFxRates } from "@/lib/fx-rates";
import { ROUTES } from "@/lib/site-links";
import { developerCanonical, developerPageMetadata, metadataForPage, productCanonical, productPageMetadata } from "@/lib/page-metadata";

type PersonalPageProps = {
  searchParams?: Promise<{
    developer?: string | string[];
    product?: string | string[];
  }>;
};

export default async function PersonalPage({ searchParams }: PersonalPageProps) {
  const resolvedSearchParams = await searchParams;
  const selectedProduct = parseProductSlug(resolvedSearchParams?.product);
  const selectedDeveloper = parseDeveloperSlug(resolvedSearchParams?.developer);
  const SelectedProductComponent = selectedProduct
    ? PRODUCT_COMPONENTS[selectedProduct]
    : null;
  const SelectedDeveloperComponent = selectedDeveloper
    ? DEVELOPER_COMPONENTS[selectedDeveloper]
    : null;
  if (SelectedProductComponent) {
    const fxRates = selectedProduct === "remittance" ? await getFxRates() : null;
    return <main className={`marketing-page product-page product-${selectedProduct}`}><SelectedProductComponent fxRates={fxRates} /></main>;
  }

  if (SelectedDeveloperComponent) {
    return <main className="marketing-page developer-page"><SelectedDeveloperComponent /></main>;
  }

  return (
    <main className="marketing-page personal-page">
      <Hero />
      <GetAPersonalAccount />
      <MoreThanTransfers />
      <EndToEndSecurity />
      <BuiltOnStability />
      <TuitionPayments />
      <SolutionsThatFit />
      <SocialProof headingClassName="md:text-[36px] lg:text-[40px] lg:leading-[48px]" />
      <CountriesSupported variant="personal" headingClassName="md:text-[36px] lg:text-[40px] lg:leading-[50px]" />
      <MarketingCTA />
      <FrequentlyAskedQuestions />
    </main>
  );
}

export async function generateMetadata({ searchParams }: PersonalPageProps): Promise<Metadata> {
  const resolvedSearchParams = await searchParams;
  const selectedProduct = parseProductSlug(resolvedSearchParams?.product);
  const selectedDeveloper = parseDeveloperSlug(resolvedSearchParams?.developer);
  if (selectedProduct) return metadataForPage(productPageMetadata[selectedProduct], productCanonical(selectedProduct));
  if (selectedDeveloper) return metadataForPage(developerPageMetadata[selectedDeveloper], developerCanonical(selectedDeveloper));

  return {
    title: "Payment infrastructure for African entrepreneurs",
    description: "Send, receive, and store value globally with Syka's modern payment infrastructure.",
    alternates: { canonical: ROUTES.personal },
  };
}
