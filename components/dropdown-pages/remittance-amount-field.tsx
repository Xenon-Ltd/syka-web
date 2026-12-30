import type { ReactNode } from "react";

// A long amount gets smaller to fit: a cut-off amount would read as a different one.
const DIGIT_WIDTH_EM = 0.56;

type AmountFieldProps = {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  onBlur: () => void;
  disabled?: boolean;
  /** The currency at the end of the field: plain text or a picker. */
  children: ReactNode;
};

export default function RemittanceAmountField({ id, label, value, onChange, onBlur, disabled = false, children }: AmountFieldProps) {
  return (
    <div>
      <label htmlFor={id} className="block text-sm leading-5 font-medium">{label}</label>
      <div className="mt-1 flex h-[59px] items-center justify-between gap-2 rounded-lg border border-[#7e7c76] pr-2 pl-4 has-[input:focus]:border-xenon-brand has-[input:focus]:ring-2 has-[input:focus]:ring-xenon-brand/25">
        <div className="@container h-full min-w-0 flex-1">
          <input
            id={id}
            type="text"
            inputMode="decimal"
            autoComplete="off"
            placeholder={disabled ? "—" : "0.00"}
            value={value}
            disabled={disabled}
            onChange={(event) => onChange(event.target.value)}
            onBlur={onBlur}
            style={{ fontSize: `min(22px, calc(100cqw / ${Math.max(value.length, 1) * DIGIT_WIDTH_EM}))` }}
            className="h-full w-full bg-transparent font-light outline-none placeholder:text-[#717182]"
          />
        </div>
        {children}
      </div>
    </div>
  );
}
