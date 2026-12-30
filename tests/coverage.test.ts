import { describe, expect, it } from "vitest";
import { supportedCountries } from "@/lib/countries";
import { currencyCodes, liveRails, onRequest } from "@/lib/coverage";
import { currencyLabel } from "@/lib/currencies";

describe("currency labels", () => {
  it("shows the code and the symbol", () => {
    expect(currencyLabel("USD")).toBe("USD/$");
    expect(currencyLabel("XOF")).toBe("XOF/CFA");
  });

  it("has a label for every Coverage currency, and no unused names or repeated codes", () => {
    const listed = new Set([...liveRails, ...onRequest].map(({ currency }) => currency));
    for (const currency of listed) expect(currencyLabel(currencyCodes[currency]), currency).toMatch(/^[A-Z]{3}\/(?!undefined)\S+$/);
    expect(Object.keys(currencyCodes).sort()).toEqual([...listed].sort());
    expect(new Set(Object.values(currencyCodes)).size).toBe(listed.size);
  });

  it("has a label for every supported corridor", () => {
    for (const { currency } of supportedCountries) expect(currencyLabel(currency)).toMatch(/^[A-Z]{3}\/(?!undefined)\S+$/);
  });
});
