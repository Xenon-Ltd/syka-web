import Image from "next/image";
import Link from "next/link";
import { HomeIcon } from "@/assets/icons";
import type { Audience } from "@/lib/audience";
import { ROUTES } from "@/lib/site-links";
import { cn } from "@/lib/utils";

const SEGMENTS: { audience: Audience; label: string; href: string; width: string }[] = [
  // Personal carries the home icon, so it is wider than the other two.
  { audience: "personal", label: "Personal", href: ROUTES.home, width: "w-[124px]" },
  { audience: "business", label: "Business", href: ROUTES.business, width: "w-[86px]" },
  { audience: "merchant", label: "Merchant", href: ROUTES.merchant, width: "w-[86px]" },
];

// The pill's size and offset under each segment. Offsets are the widths of the segments before it.
const PILL: Record<Audience, string> = {
  personal: "w-[124px] translate-x-0",
  business: "w-[86px] translate-x-[124px]",
  merchant: "w-[86px] translate-x-[210px]",
};

type AudienceSwitchProps = {
  /** The side the pill sits under. */
  pillAudience: Audience;
  /** False for the first frames, so a side read after hydration jumps into place. */
  canSlide: boolean;
  onNavigate?: () => void;
};

/** The Personal (with the home icon) / Business / Merchant switch (Figma node 9039:10683). */
export default function AudienceSwitch({ pillAudience, canSlide, onNavigate }: AudienceSwitchProps) {
  // Same timing as the pill, so a label changes as the pill arrives under it.
  const timing = canSlide && "duration-200 ease-[var(--ease-in-out)]";

  return (
    <div className="relative inline-flex rounded-full bg-[#F0F0F0] p-1">
      <span
        aria-hidden
        className={cn(
          "pointer-events-none absolute inset-y-1 left-1 rounded-full bg-white shadow-[0_1px_3px_rgba(37,32,92,0.12)]",
          PILL[pillAudience],
          canSlide && "transition-[translate,width]",
          timing,
        )}
      />
      {SEGMENTS.map((segment) => {
        const isActive = segment.audience === pillAudience;
        return (
          <Link
            key={segment.audience}
            href={segment.href}
            onClick={onNavigate}
            className={cn(
              "relative z-10 inline-flex h-8 items-center justify-center gap-1.5 rounded-full text-base leading-4 text-[#25205C] active:scale-[0.97] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#25205C]",
              segment.width,
              segment.audience === "personal" && "pr-2 pl-1",
              canSlide && "transition-[color,scale]",
              timing,
              isActive ? "font-semibold" : "hover:text-[#1377BC]",
            )}
          >
            {segment.audience === "personal" && (
              <span aria-hidden className="inline-flex h-8 w-[34px] shrink-0 items-center justify-center rounded-full bg-[#F9B004]">
                <Image src={HomeIcon} alt="" width={24} height={24} className="size-6" />
              </span>
            )}
            {segment.label}
          </Link>
        );
      })}
    </div>
  );
}
