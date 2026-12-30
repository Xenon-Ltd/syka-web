import Image from "next/image";
import { GH, NG, GB, US, MORE, CA } from "@/assets/icons/countries";
import Header from "@/components/layout/header";
import HeroGlobe from "@/components/business/hero-globe";
import { CompanyFAQ, DemoButton } from "@/components/company/shared";
import CurrencyTooltip from "@/components/currency-tooltip";
import { Reveal } from "@/components/dropdown-pages/shared";
import styles from "@/components/company/company.module.css";
import { coverageFlag, currencyCodes, liveRails, onRequest, type CoverageCountry } from "@/lib/coverage";
import { metadataForPage } from "@/lib/page-metadata";
import { ROUTES } from "@/lib/site-links";

export const metadata = metadataForPage({
  title: "Coverage",
  description: "Explore Syka’s supported countries and currencies, and speak to our team about the payment corridors your business needs.",
}, ROUTES.coverage);

const flags = [
  { image: CA, name: "Canada" },
  { image: GH, name: "Ghana" },
  { image: NG, name: "Nigeria" },
  { image: GB, name: "United Kingdom" },
  { image: US, name: "United States" },
  { image: MORE, name: "and more countries" },
];

function CountryList({ countries, className }: { countries: CoverageCountry[]; className: string }) {
  return (
    <ul className={className}>
      {countries.map(({ code, name, currency }) => (
        /* A tap focuses the card, so touch screens show the label too. Tab skips the 80+ cards. */
        <li key={code} tabIndex={-1} className={`${styles.countryCard} group outline-none`}>
          <span className="relative">
            <Image src={coverageFlag(code)} alt="" width={46} height={46} />
            <CurrencyTooltip currency={currencyCodes[currency]} className="group-focus:translate-y-0 group-focus:opacity-100" />
          </span>
          <h3>{name}</h3>
          <p>{currency}</p>
        </li>
      ))}
    </ul>
  );
}

export default function CoveragePage() {
  return (
    <main className={`${styles.page} ${styles.coveragePage}`}>
      <section className={styles.coverageHero} aria-labelledby="coverage-heading">
        <div className={styles.heroArtwork} aria-hidden="true">
          <div className={styles.coverageGlobe}>
            <HeroGlobe framing="full" className="h-full" />
          </div>
        </div>
        <Header tone="dark" />
        <div className={`${styles.container} ${styles.heroCopy}`}>
          <div className={styles.socialProof}>
            <div className={styles.flags}>{flags.map(({ image, name }) => <Image key={name} src={image} alt={name} width={36} height={36} />)}</div>
            <p>Over 3000 businesses in 7+ countries use SYKA</p>
          </div>
          <h1 id="coverage-heading">Global reach.<br />Local payments.<br />With Syka.</h1>
          <p>Receive USD through ACH, Fedwire, and SWIFT virtual accounts with Syka. Pay locally in 80+ currencies, expand into major emerging markets on request, and use USD SWIFT delivery for destinations beyond local coverage.</p>
        </div>
      </section>

      <div className={`${styles.container} ${styles.coverageBody}`}>
        <Reveal>
          <section className={styles.coverageRow} aria-labelledby="live-heading">
            <div className={styles.coverageIntro}>
              <h2 id="live-heading">Live rails <sup aria-label={`${liveRails.length} entries`}>{liveRails.length}</sup></h2>
              <p>Local payout rails available today, with same-day or T+1 settlement in their native currency.</p>
              <DemoButton />
            </div>
            <CountryList countries={liveRails} className={styles.countryGrid} />
          </section>
        </Reveal>

        <Reveal>
          <section className={styles.coverageRow} aria-labelledby="request-heading">
            <div className={styles.coverageIntro}>
              <h2 id="request-heading">On-request <sup aria-label={`${onRequest.length} entries`}>{onRequest.length}</sup></h2>
              <p>Existing corridors we support for partners with a forecast—typically major emerging-market currencies.</p>
              <DemoButton />
            </div>
            <CountryList countries={onRequest} className={`${styles.countryGrid} ${styles.requestGrid}`} />
          </section>
        </Reveal>
      </div>
      <CompanyFAQ />
    </main>
  );
}
