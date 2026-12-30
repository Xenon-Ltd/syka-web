import type { FxRates, ReceiveCurrency, SendCurrency } from "@/lib/fx-rates";

// Fee from the design (Figma node 9344:10361).
export const TRANSFER_FEE_USD = 1.99;

export type AmountField = "send" | "receive";

// Receive amounts can be thousands of times larger than send amounts.
const MAX_WHOLE_DIGITS: Record<AmountField, number> = { send: 6, receive: 10 };

const roundToCents = (value: number) => Math.round((value + Number.EPSILON) * 100) / 100;

const moneyFormat = new Intl.NumberFormat("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const rateFormat = new Intl.NumberFormat("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 4 });

export const formatMoney = (value: number) => moneyFormat.format(value);
export const formatRate = (value: number) => rateFormat.format(value);

/** True when the text can be an amount: digits, thousands commas and up to two decimals. */
export function isAmountText(text: string, field: AmountField): boolean {
  const match = /^(\d*)(\.\d{0,2})?$/.exec(text.replace(/,/g, ""));
  return match !== null && match[1].length <= MAX_WHOLE_DIGITS[field];
}

/** The amount in the text, or null when it holds no digits. */
export function parseAmount(text: string): number | null {
  const plain = text.replace(/,/g, "");
  return /\d/.test(plain) ? Number(plain) : null;
}

/** Receive units for 1 unit of the send currency. Four decimals, so the rate on the card is the rate the card multiplies by. */
export function crossRate({ rates }: FxRates, from: SendCurrency, to: ReceiveCurrency): number {
  return Math.round((rates[to] / rates[from]) * 10_000) / 10_000;
}

/** The USD fee in the send currency. `sendPerUsd` is send units for 1 USD. */
export const transferFee = (sendPerUsd: number) => roundToCents(TRANSFER_FEE_USD * sendPerUsd);

/** Works out both amounts from the one that the visitor typed. `rate` is receive units for 1 send unit. */
export function convert(field: AmountField, amount: number | null, rate: number | null): Record<AmountField, number | null> {
  if (amount === null || rate === null) return { send: null, receive: null, [field]: amount };
  return field === "send"
    ? { send: amount, receive: roundToCents(amount * rate) }
    : { send: roundToCents(amount / rate), receive: amount };
}

export function quoteFees(send: number | null, hasWelcomeRate: boolean, fee: number) {
  const discount = hasWelcomeRate ? fee : 0;
  return { fee, discount, total: send ? roundToCents(send + fee - discount) : 0 };
}
