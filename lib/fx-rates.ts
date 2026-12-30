// USD rates from ExchangeRate-API's open endpoint: no key, updated once a day.
// Its terms allow caching and need the attribution link that the calculator shows.
// Stand-in until Syka's own rates are available.
const RATES_URL = "https://open.er-api.com/v6/latest/USD";
const TIMEOUT_MS = 2500;
const REVALIDATE_SECONDS = 3600;

export const SEND_CURRENCIES = ["USD", "GBP", "CAD", "EUR"] as const;
export type SendCurrency = (typeof SEND_CURRENCIES)[number];

export const RECEIVE_CURRENCIES = ["GHS", "NGN", "KES", "UGX", "TZS", "RWF", "ETB", "ZMW", "CDF", "BWP", "ZAR"] as const;
export type ReceiveCurrency = (typeof RECEIVE_CURRENCIES)[number];

export type Currency = SendCurrency | ReceiveCurrency;

export type FxRates = {
  /** Units of each currency for 1 USD. */
  rates: Record<Currency, number>;
  /** When the provider last updated the rates (ISO 8601, UTC). */
  updatedAt: string;
};

const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === "object" && value !== null;

/** Checks the provider's answer. Throws when a field or a currency is missing or wrong. */
export function parseFxRates(body: unknown): FxRates {
  if (!isRecord(body) || body.result !== "success" || body.base_code !== "USD" || !isRecord(body.rates)) {
    throw new Error("Unexpected exchange rate response");
  }
  const { rates: source, time_last_update_unix: updated } = body;
  if (typeof updated !== "number" || !Number.isFinite(updated) || updated <= 0) throw new Error("Exchange rate response has no update time");

  const rates = Object.fromEntries(
    [...SEND_CURRENCIES, ...RECEIVE_CURRENCIES].map((currency) => {
      const rate = source[currency];
      if (typeof rate !== "number" || !Number.isFinite(rate) || rate <= 0) throw new Error(`Exchange rate response has no ${currency} rate`);
      return [currency, rate];
    }),
  ) as Record<Currency, number>;

  return { rates, updatedAt: new Date(updated * 1000).toISOString() };
}

/** Today's rates, or null when the provider fails. The calculator then says that no rate is available. */
export async function getFxRates(): Promise<FxRates | null> {
  try {
    const response = await fetch(RATES_URL, { next: { revalidate: REVALIDATE_SECONDS }, signal: AbortSignal.timeout(TIMEOUT_MS) });
    if (!response.ok) throw new Error(`Exchange rate request failed with status ${response.status}`);
    return parseFxRates(await response.json());
  } catch (error) {
    console.error("Could not load exchange rates", error);
    return null;
  }
}
