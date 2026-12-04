import Image, { type StaticImageData } from "next/image";
import { cn } from "@/lib/utils";

export type TransferCardProps = {
  flag: StaticImageData;
  country: string;
  name: string;
  place: string;
  amountLabel: string;
  amount: string;
  methodsLabel: string;
  methods: readonly string[];
  /** The panel colour behind the flag. */
  tone: "navy" | "sky";
  /** A status badge beside the name, such as "Received". */
  status?: string;
};

/** One side of the example transfer in the personal hero. */
export default function TransferCard({ flag, country, name, place, amountLabel, amount, methodsLabel, methods, tone, status }: TransferCardProps) {
  const isReceiver = Boolean(status);

  return (
    <div className="w-full max-w-[290px] sm:w-[260px] lg:w-[280px] rounded-2xl border border-[#E6E8EF] bg-white p-3 text-left shadow-[0_18px_40px_-18px_rgba(37,32,92,0.25)]">
      <div className={cn("flex h-[104px] items-center justify-center rounded-xl md:h-[120px]", tone === "navy" ? "bg-[#25205C]" : "bg-[#E4F4FB]")}>
        <Image src={flag} alt={country} width={64} height={64} className="size-14 rounded-full ring-4 ring-white/80 md:size-16" />
      </div>

      <div className="mt-3 flex items-start justify-between gap-3 px-1">
        <div>
          <p className="text-base leading-6 font-semibold text-[#1F2238]">{name}</p>
          <p className="text-sm leading-5 text-[#6A7280]">{place}</p>
        </div>
        {status && (
          <span className="shrink-0 rounded-lg border border-[#8FD3A6] bg-[#EEFAF1] px-2 py-1 text-xs leading-4 font-medium text-[#1E7A3D]">
            ✓ {status}
          </span>
        )}
      </div>

      <div className="mx-1 my-3 h-px bg-[#ECEEF3]" />

      <div className="px-1">
        <p className="text-xs leading-4 text-[#8893A4]">{amountLabel}</p>
        <p className="mt-1 text-xl leading-7 font-bold text-[#1F2238] tabular-nums">{amount}</p>
        <p className="sr-only">{methodsLabel}:</p>
        <ul className="mt-3 flex flex-wrap gap-2">
          {methods.map((method) => (
            <li
              key={method}
              className={cn(
                "rounded-lg px-2.5 py-1 text-xs leading-5",
                isReceiver ? "border border-[#8FD3A6] bg-[#EEFAF1] text-[#1E7A3D]" : "bg-[#F2F3F6] text-[#3D4756]",
              )}
            >
              {method}
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
