import { cn } from "@/lib/utils";

type PaymentChipProps = { amount: string; rail: string; status: string; className?: string };

/** The "−$75,000.00 · Fedwire · sent" chip on the hero globe (Figma node 9035:10211). */
export default function PaymentChip({ amount, rail, status, className }: PaymentChipProps) {
  return (
    <p
      className={cn(
        "inline-flex items-center gap-2 rounded-full border-[1.8px] border-[rgba(121,192,232,0.35)] bg-[#206BA3] py-1.5 pr-4 pl-2 text-sm leading-5 whitespace-nowrap shadow-[0_12px_30px_-12px_rgba(19,60,110,0.55)] md:gap-3 md:text-[20px] md:leading-5",
        className,
      )}
    >
      <span aria-hidden className="flex size-6 items-center justify-center rounded-full bg-[#8ECBEE] text-sm font-bold text-white md:size-[29px] md:text-lg">
        $
      </span>
      <span className="font-medium text-[#F8FAFC] tabular-nums">{amount}</span>
      <span aria-hidden className="text-[#94A3B8]">·</span>
      <span className="text-[#DBE7F7]">{rail}</span>
      <span aria-hidden className="text-white">·</span>
      <span className="text-white">{status}</span>
    </p>
  );
}
