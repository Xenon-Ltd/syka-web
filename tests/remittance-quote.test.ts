import { afterEach, describe, expect, it, vi } from "vitest";
import { getFxRates, parseFxRates, RECEIVE_CURRENCIES, type FxRates } from "@/lib/fx-rates";
import { convert, crossRate, formatMoney, formatRate, isAmountText, parseAmount, quoteFees, transferFee } from "@/lib/remittance-quote";

const response = (rates: Record<string, unknown> = {}) => ({
  result: "success",
  base_code: "USD",
  time_last_update_unix: 1798588952,
  rates: { ...Object.fromEntries(RECEIVE_CURRENCIES.map((code) => [code, 10])), USD: 1, GBP: 0.783694, CAD: 1.43864, EUR: 0.938888, GHS: 12.062172, ...rates },
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("exchange rates", () => {
  it("reads the rates and their date", () => {
    const { rates, updatedAt } = parseFxRates(response());
    expect(rates.GHS).toBe(12.062172);
    expect(updatedAt).toBe("2026-12-30T00:02:32.000Z");
  });

  it("refuses a response with an error, a missing rate or a wrong rate", () => {
    expect(() => parseFxRates({ result: "error" })).toThrow();
    expect(() => parseFxRates(null)).toThrow();
    expect(() => parseFxRates(response({ GBP: undefined }))).toThrow("GBP");
    for (const NGN of [undefined, 0, -1, "1393"]) expect(() => parseFxRates(response({ NGN }))).toThrow("NGN");
  });

  it("gives no rate, and logs the error, when the provider fails", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => undefined);
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response("", { status: 429 })));
    expect(await getFxRates()).toBeNull();
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("offline")));
    expect(await getFxRates()).toBeNull();
    expect(log).toHaveBeenCalledTimes(2);
  });
});

describe("transfer amounts", () => {
  it("converts in both directions", () => {
    expect(convert("send", 1000, 12.0622)).toEqual({ send: 1000, receive: 12062.2 });
    expect(convert("receive", 12062.2, 12.0622)).toEqual({ send: 1000, receive: 12062.2 });
  });

  it("keeps the typed amount and leaves the other empty without a rate or an amount", () => {
    expect(convert("send", 50, null)).toEqual({ send: 50, receive: null });
    expect(convert("receive", null, 12)).toEqual({ send: null, receive: null });
  });

  it("works out the rate and the fee for each send currency", () => {
    const fx: FxRates = parseFxRates(response());
    expect(crossRate(fx, "USD", "GHS")).toBe(12.0622);
    expect(crossRate(fx, "GBP", "GHS")).toBe(15.3914);
    expect(crossRate(fx, "CAD", "GHS")).toBe(8.3844);
    expect(crossRate(fx, "EUR", "GHS")).toBe(12.8473);
    expect(transferFee(fx.rates.USD)).toBe(1.99);
    expect(transferFee(fx.rates.GBP)).toBe(1.56);
  });

  it("adds the fee only without the welcome rate", () => {
    expect(quoteFees(1000, true, 1.99)).toEqual({ fee: 1.99, discount: 1.99, total: 1000 });
    expect(quoteFees(1000, false, 1.99)).toEqual({ fee: 1.99, discount: 0, total: 1001.99 });
    expect(quoteFees(null, false, 1.99).total).toBe(0);
  });

  it("accepts only amounts", () => {
    for (const text of ["", "1", "1,000.50", ".5", "999999"]) expect(isAmountText(text, "send")).toBe(true);
    for (const text of ["abc", "-1", "1.234", "1.2.3", "1e5", "1000000"]) expect(isAmountText(text, "send")).toBe(false);
    expect(parseAmount("1,000.50")).toBe(1000.5);
    expect(parseAmount(".")).toBeNull();
  });

  it("formats amounts and rates", () => {
    expect(formatMoney(12062.2)).toBe("12,062.20");
    expect(formatRate(12.0622)).toBe("12.0622");
    expect(formatRate(17.9)).toBe("17.90");
  });
});
