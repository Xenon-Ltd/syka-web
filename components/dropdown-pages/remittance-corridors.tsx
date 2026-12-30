"use client";

import type { CurrencyCode } from "@/lib/currencies";
import CurrencyTooltip from "../currency-tooltip";
import RemittanceFlag from "./remittance-flag";
import { CONTENT, ProductCTA, Reveal } from "./shared";

type Corridor = { code: string; name: string; currency: CurrencyCode };
type Direction = { id: string; title: string; count: string; description: string; cta: string; countries: Corridor[] };

const DIRECTIONS: Direction[] = [
  {
    id: "send-from",
    title: "Send from",
    count: "4",
    description: "Syka helps you to accept senders.",
    cta: "Send money now",
    countries: [
      { code: "us", name: "United States", currency: "USD" },
      { code: "gb", name: "United Kingdom", currency: "GBP" },
      { code: "ca", name: "Canada", currency: "CAD" },
      { code: "eu", name: "Europe", currency: "EUR" },
    ],
  },
  {
    id: "send-to",
    title: "Send to",
    count: "12+",
    description: "Syka helps you to receive from some African and countries using XAF and XOF.",
    cta: "Create account now",
    countries: [
      { code: "gh", name: "Ghana", currency: "GHS" },
      { code: "ng", name: "Nigeria", currency: "NGN" },
      { code: "ke", name: "Kenya", currency: "KES" },
      { code: "ug", name: "Uganda", currency: "UGX" },
      { code: "tz", name: "Tanzania", currency: "TZS" },
      { code: "rw", name: "Rwanda", currency: "RWF" },
      { code: "et", name: "Ethiopia", currency: "ETB" },
      { code: "zm", name: "Zambia", currency: "ZMW" },
      { code: "cd", name: "DR Congo", currency: "CDF" },
      { code: "bw", name: "Botswana", currency: "BWP" },
      { code: "za", name: "South Africa", currency: "ZAR" },
    ],
  },
];

/** Where money can be sent from and to (Figma nodes 9350:13578 and 9354:14209). */
export default function RemittanceCorridors() {
  return (
    <section aria-label="Where you can send from and to">
      <div className={`${CONTENT} space-y-20 lg:space-y-[150px]`}>
        {DIRECTIONS.map(({ id, title, count, description, cta, countries }) => (
          <Reveal key={id} className="grid gap-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,676px)]">
            <div>
              <h2 className="flex gap-3 whitespace-nowrap text-[40px] leading-none tracking-[-0.02em] text-xenon-gray lg:text-[45.6px]">
                {title}
                <span className="-mt-1 text-[19px] leading-[19px]">{count}</span>
              </h2>
              <p className="mt-3 max-w-[210px] text-[13px] leading-[18px] text-balance text-xenon-gray">{description}</p>
              <ProductCTA className="mt-10 w-[183px] bg-xenon px-5 text-base leading-6 font-normal shadow-none hover:bg-xenon-600">{cta}</ProductCTA>
            </div>
            {/* Both lists use the same six flag-wide columns, so their flags line up. */}
            <ul className={`grid justify-between gap-y-6 max-sm:justify-around sm:grid-cols-[repeat(4,80px)] md:grid-cols-[repeat(6,80px)] ${countries.length > 4 ? "grid-cols-[repeat(3,80px)]" : "grid-cols-[repeat(2,80px)]"}`}>
              {countries.map(({ code, name, currency }) => (
                <li key={code}>
                  <div tabIndex={0} className="group relative flex flex-col items-center gap-4 rounded-lg outline-none focus-visible:ring-2 focus-visible:ring-xenon focus-visible:ring-offset-4">
                    <RemittanceFlag code={code} />
                    {/* The design's #D1C8B6 is too faint to read on white; Coverage uses the same darker grey. */}
                    <span className="relative text-center text-[15px] whitespace-nowrap leading-[18px] text-xenon-gray">{name}</span>
                    {/* A tap focuses the flag, so touch screens show the currency too. */}
                    <CurrencyTooltip currency={currency} className="group-focus:translate-y-0 group-focus:opacity-100" />
                  </div>
                </li>
              ))}
            </ul>
          </Reveal>
        ))}
      </div>
    </section>
  );
}
