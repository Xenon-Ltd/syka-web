"use client";

import Image from "next/image";
import { motion, useReducedMotion } from "framer-motion";
import { SykaLogoWhite } from "@/assets/icons";
import { EASE_OUT } from "@/lib/animation";
import { cn } from "@/lib/utils";

// An illustration of one payment, not live data.
const RECEIPT = {
  title: "Payment receipt",
  status: "Paid",
  amountLabel: "Amount paid",
  amount: "$75,000.00",
};

const HIDDEN = { opacity: 0, transform: "translateY(16px) scale(0.95)" };
const SHOWN = { opacity: 1, transform: "translateY(0px) scale(1)" };

/**
 * The payment receipt on the Business hero globe. It pops up once, when it
 * first scrolls into view, and then stays. It follows the style of the Personal
 * hero's transfer cards. With reduced motion it appears without movement.
 */
export default function PaymentReceipt({ className }: { className?: string }) {
  const reducedMotion = useReducedMotion();

  return (
    <motion.div
      aria-hidden
      data-payment-receipt
      initial={HIDDEN}
      whileInView={SHOWN}
      viewport={{ once: true, amount: 0.5 }}
      transition={reducedMotion ? { duration: 0 } : { duration: 0.5, ease: EASE_OUT, delay: 0.6 }}
      className={cn(
        "pointer-events-none w-[230px] rounded-2xl border border-[#E6E8EF] bg-white p-3 text-left shadow-[0_18px_40px_-18px_rgba(0,0,0,0.6)] lg:w-[250px]",
        className,
      )}
    >
      <div className="flex h-9 items-center justify-between gap-3 rounded-lg bg-[#25205C] px-3">
        <Image src={SykaLogoWhite} alt="" className="h-[18px] w-auto" />
        <p className="text-xs leading-4 font-medium text-white">{RECEIPT.title}</p>
      </div>

      <div className="mt-3 flex items-end justify-between gap-3 px-1 pb-1">
        <div>
          <p className="text-xs leading-4 text-[#6A7280]">{RECEIPT.amountLabel}</p>
          <p className="mt-1 text-2xl leading-8 font-bold text-[#1F2238] tabular-nums">{RECEIPT.amount}</p>
        </div>
        <span className="mb-1 shrink-0 rounded-lg border border-[#8FD3A6] bg-[#EEFAF1] px-2 py-1 text-xs leading-4 font-medium text-[#1E7A3D]">
          ✓ {RECEIPT.status}
        </span>
      </div>
    </motion.div>
  );
}
