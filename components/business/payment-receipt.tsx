"use client";

import Image from "next/image";
import { motion, useReducedMotion, type Transition } from "framer-motion";
import { SykaLogoWhite } from "@/assets/icons";
import { EASE_OUT } from "@/lib/animation";
import { cn } from "@/lib/utils";

// An illustration of one payment, not live data.
const RECEIPT = {
  title: "Payment receipt",
  status: "Paid",
  amountLabel: "Amount paid",
  amount: "$75,000.00",
  rows: [
    { label: "From", value: "Accra, Ghana" },
    { label: "To", value: "London, UK" },
    { label: "Paid by", value: "Bank transfer" },
  ],
};

const HIDDEN = { opacity: 0, transform: "translateY(16px) scale(0.95)" };
const SHOWN = { opacity: 1, transform: "translateY(0px) scale(1)" };

// One loop: 0.5s in, 3s hold, 0.3s out, then a pause. The first pop waits for
// the globe's own entrance.
const LOOP_SECONDS = 3.8;
const POP_LOOP: Transition = {
  duration: LOOP_SECONDS,
  times: [0, 0.5 / LOOP_SECONDS, 3.5 / LOOP_SECONDS, 1],
  ease: [EASE_OUT, "linear", EASE_OUT],
  delay: 0.9,
  repeat: Infinity,
  repeatDelay: 1.4,
};

/**
 * The payment receipt that pops up on the Business hero globe. It follows the
 * style of the Personal hero's transfer cards. With reduced motion it stays
 * visible and does not move.
 */
export default function PaymentReceipt({ isInView, className }: { isInView: boolean; className?: string }) {
  const reducedMotion = useReducedMotion();
  const loop = {
    opacity: [0, 1, 1, 0],
    transform: [HIDDEN.transform, SHOWN.transform, SHOWN.transform, "translateY(-6px) scale(0.98)"],
  };

  return (
    <motion.div
      aria-hidden
      data-payment-receipt
      initial={HIDDEN}
      animate={reducedMotion ? SHOWN : isInView ? loop : HIDDEN}
      transition={reducedMotion ? { duration: 0 } : POP_LOOP}
      className={cn(
        "pointer-events-none w-[250px] rounded-2xl border border-[#E6E8EF] bg-white p-3 text-left shadow-[0_18px_40px_-18px_rgba(0,0,0,0.6)] lg:w-[280px]",
        className,
      )}
    >
      <div className="flex h-12 items-center justify-between gap-3 rounded-xl bg-[#25205C] px-3">
        <Image src={SykaLogoWhite} alt="" className="h-6 w-auto" />
        <p className="text-sm leading-5 font-medium text-white">{RECEIPT.title}</p>
      </div>

      <div className="mt-3 flex items-end justify-between gap-3 px-1">
        <div>
          <p className="text-xs leading-4 text-[#6A7280]">{RECEIPT.amountLabel}</p>
          <p className="mt-1 text-2xl leading-8 font-bold text-[#1F2238] tabular-nums">{RECEIPT.amount}</p>
        </div>
        <span className="mb-1 shrink-0 rounded-lg border border-[#8FD3A6] bg-[#EEFAF1] px-2 py-1 text-xs leading-4 font-medium text-[#1E7A3D]">
          ✓ {RECEIPT.status}
        </span>
      </div>

      <div className="mx-1 my-3 border-t border-dashed border-[#D5D9E3]" />

      <dl className="px-1 pb-1 space-y-1.5 text-sm leading-5">
        {RECEIPT.rows.map(({ label, value }) => (
          <div key={label} className="flex justify-between gap-3">
            <dt className="text-[#6A7280]">{label}</dt>
            <dd className="font-medium text-[#1F2238]">{value}</dd>
          </div>
        ))}
      </dl>
    </motion.div>
  );
}
