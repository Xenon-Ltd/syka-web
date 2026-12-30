import { currencyLabel, type CurrencyCode } from "@/lib/currencies";
import { cn } from "@/lib/utils";

/** The currency code and symbol above a country. Its parent needs `group relative`, and shows it on hover or keyboard focus. */
export default function CurrencyTooltip({ currency, className }: { currency: CurrencyCode; className?: string }) {
  return (
    <span role="tooltip" className={cn("pointer-events-none absolute bottom-full left-1/2 z-20 mb-2 -translate-x-1/2 translate-y-1 whitespace-nowrap rounded-md bg-xenon-primary px-2.5 py-1.5 text-xs font-semibold text-white opacity-0 shadow-lg transition-[opacity,translate] duration-150 ease-out group-hover:translate-y-0 group-hover:opacity-100 group-focus-visible:translate-y-0 group-focus-visible:opacity-100", className)}>
      {currencyLabel(currency)}
    </span>
  );
}
