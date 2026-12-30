"use client";

import { useId, useState } from "react";
import type { FxRates, ReceiveCurrency, SendCurrency } from "@/lib/fx-rates";
import { convert, crossRate, formatMoney, formatRate, isAmountText, parseAmount, quoteFees, transferFee, type AmountField } from "@/lib/remittance-quote";
import RemittanceAmountField from "./remittance-amount-field";
import RemittanceCurrencyPicker, { type CurrencyOption } from "./remittance-currency-picker";
import { ProductCTA } from "./shared";

const SEND_OPTIONS: CurrencyOption<SendCurrency>[] = [
  { code: "USD", flag: "us", name: "United States" },
  { code: "GBP", flag: "gb", name: "United Kingdom" },
  { code: "CAD", flag: "ca", name: "Canada" },
  { code: "EUR", flag: "eu", name: "Europe" },
];

const RECEIVE_OPTIONS: CurrencyOption<ReceiveCurrency>[] = [
  { code: "GHS", flag: "gh", name: "Ghana" },
  { code: "NGN", flag: "ng", name: "Nigeria" },
  { code: "KES", flag: "ke", name: "Kenya" },
  { code: "UGX", flag: "ug", name: "Uganda" },
  { code: "TZS", flag: "tz", name: "Tanzania" },
  { code: "RWF", flag: "rw", name: "Rwanda" },
  { code: "ETB", flag: "et", name: "Ethiopia" },
  { code: "ZMW", flag: "zm", name: "Zambia" },
  { code: "CDF", flag: "cd", name: "DR Congo" },
  { code: "BWP", flag: "bw", name: "Botswana" },
  { code: "ZAR", flag: "za", name: "South Africa" },
];

const dateFormat = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
const amountText = (amount: number | null) => (amount === null ? "" : formatMoney(amount));

/** Works out a transfer at today's market rate (Figma node 9344:10361). */
export default function RemittanceCalculator({ fxRates }: { fxRates: FxRates | null }) {
  const id = useId();
  // Only the typed amount is stored. The other one always follows from it.
  const [typed, setTyped] = useState<{ field: AmountField; text: string }>({ field: "send", text: "1,000.00" });
  const [sendCurrency, setSendCurrency] = useState<SendCurrency>("USD");
  const [receiveCurrency, setReceiveCurrency] = useState<ReceiveCurrency>("GHS");
  const [hasWelcomeRate, setHasWelcomeRate] = useState(true);

  const rate = fxRates && crossRate(fxRates, sendCurrency, receiveCurrency);
  const amounts = convert(typed.field, parseAmount(typed.text), rate);
  const { fee, discount, total } = quoteFees(amounts.send, hasWelcomeRate, transferFee(fxRates?.rates[sendCurrency] ?? 1));

  const fieldProps = (field: AmountField) => ({
    id: `${id}-${field}`,
    value: typed.field === field ? typed.text : amountText(amounts[field]),
    onChange: (text: string) => {
      if (isAmountText(text, field)) setTyped({ field, text });
    },
    onBlur: () => {
      if (typed.field === field) setTyped({ field, text: amountText(parseAmount(typed.text)) });
    },
  });

  // A new currency keeps the send amount, and the receive amount follows from it.
  const keepSendAmount = () => setTyped({ field: "send", text: amountText(amounts.send) });
  const changeSendCurrency = (next: SendCurrency) => {
    keepSendAmount();
    setSendCurrency(next);
  };
  const changeReceiveCurrency = (next: ReceiveCurrency) => {
    keepSendAmount();
    setReceiveCurrency(next);
  };

  return (
    <div className="w-full max-w-[446px] rounded-2xl bg-white p-5 text-[#242620] shadow-[0_2px_8px_rgba(0,0,0,0.16)] sm:p-6">
      <div className="space-y-6">
        <RemittanceAmountField label="You send" {...fieldProps("send")}>
          {/* Without rates the fee is known in USD only. */}
          <RemittanceCurrencyPicker label="Send currency" value={sendCurrency} options={SEND_OPTIONS} onChange={changeSendCurrency} disabled={fxRates === null} />
        </RemittanceAmountField>

        <RemittanceAmountField label="They receive" disabled={rate === null} {...fieldProps("receive")}>
          <RemittanceCurrencyPicker label="Receive currency" value={receiveCurrency} options={RECEIVE_OPTIONS} onChange={changeReceiveCurrency} />
        </RemittanceAmountField>

        <div className="flex items-center justify-between gap-4 text-lg leading-[25px]">
          <div>
            <p id={`${id}-welcome`}>Welcome rate</p>
            <p className="mt-0.5">{rate === null ? "Today’s rate is not available" : `1 ${sendCurrency} = ${formatRate(rate)} ${receiveCurrency}`}</p>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={hasWelcomeRate}
            aria-labelledby={`${id}-welcome`}
            onClick={() => setHasWelcomeRate((on) => !on)}
            className={`h-[30px] w-[50px] shrink-0 cursor-pointer rounded-full p-px transition-colors focus-visible:ring-2 focus-visible:ring-xenon-brand focus-visible:ring-offset-2 focus-visible:outline-none ${hasWelcomeRate ? "bg-xenon-brand" : "bg-[#7e7c76]"}`}
          >
            <span className={`block size-7 rounded-full bg-white transition-transform motion-reduce:transition-none ${hasWelcomeRate ? "translate-x-5" : ""}`} />
          </button>
        </div>

        <dl className="space-y-2 rounded-lg border border-[#e1ddd7] p-4 text-lg leading-[25px]">
          <div className="flex justify-between gap-4"><dt>Fee</dt><dd>{formatMoney(fee)} {sendCurrency}</dd></div>
          <div className={`flex justify-between gap-4 ${hasWelcomeRate ? "font-semibold text-[#397882]" : ""}`}>
            <dt>Fee discount</dt>
            <dd>{discount > 0 ? "-" : ""}{formatMoney(discount)} {sendCurrency}</dd>
          </div>
          <div className="flex justify-between gap-4"><dt>Total</dt><dd>{formatMoney(total)} {sendCurrency}</dd></div>
        </dl>
      </div>

      <ProductCTA className="mt-6 min-h-[54px] w-full rounded-full text-base font-bold shadow-none">Send money now</ProductCTA>

      {fxRates && (
        <p className="mt-3 text-center text-xs leading-4 text-xenon-gray">
          Market rate from {dateFormat.format(new Date(fxRates.updatedAt))}. Your final rate may differ.{" "}
          <a href="https://www.exchangerate-api.com" target="_blank" rel="noopener noreferrer" className="whitespace-nowrap underline">Rates By Exchange Rate API</a>
        </p>
      )}
    </div>
  );
}
