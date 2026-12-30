import { ChevronDown } from "lucide-react";
import RemittanceFlag from "./remittance-flag";

export type CurrencyOption<Code extends string> = { code: Code; flag: string; name: string };

type CurrencyPickerProps<Code extends string> = {
  label: string;
  value: Code;
  options: CurrencyOption<Code>[];
  onChange: (code: Code) => void;
  disabled?: boolean;
};

export default function RemittanceCurrencyPicker<Code extends string>({ label, value, options, onChange, disabled = false }: CurrencyPickerProps<Code>) {
  const selected = options.find(({ code }) => code === value);
  return (
    <span className={`relative flex items-center gap-1 rounded-full p-2 text-lg leading-[25px] font-medium has-[select:focus-visible]:ring-2 has-[select:focus-visible]:ring-xenon-brand ${disabled ? "" : "bg-[#efece7]"}`}>
      {selected && <span className="overflow-hidden rounded-full"><RemittanceFlag code={selected.flag} size={24} /></span>}
      {value}
      {!disabled && <ChevronDown aria-hidden className="size-4" />}
      {/* The native picker lies over the pill, so the phone's own list opens. */}
      <select
        aria-label={label}
        value={value}
        disabled={disabled}
        onChange={(event) => {
          const next = options.find(({ code }) => code === event.target.value);
          if (next) onChange(next.code);
        }}
        className="absolute inset-0 w-full cursor-pointer appearance-none text-base opacity-0 disabled:cursor-default"
      >
        {options.map(({ code, name }) => (
          <option key={code} value={code}>{`${code} – ${name}`}</option>
        ))}
      </select>
    </span>
  );
}
