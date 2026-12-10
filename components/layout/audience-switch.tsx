import { House } from "lucide-react";
import Link from "next/link";
import type { Audience, PillTarget } from "@/lib/audience";
import { ROUTES } from "@/lib/site-links";
import { cn } from "@/lib/utils";

const SEGMENTS: { audience: Audience; label: string; href: string; width: string }[] = [
  { audience: "personal", label: "Personal", href: ROUTES.personal, width: "w-[86px]" },
  { audience: "business", label: "Business", href: ROUTES.business, width: "w-[86px]" },
  { audience: "merchant", label: "Merchant", href: ROUTES.merchant, width: "w-[86px]" },
];

// The pill's size and offset under each segment. Offsets are the widths of the segments before it.
// The Home icon segment is 40px wide, so every side starts 40px in.
const PILL: Record<PillTarget, string> = {
  home: "w-10 translate-x-0",
  personal: "w-[86px] translate-x-10",
  business: "w-[86px] translate-x-[126px]",
  merchant: "w-[86px] translate-x-[212px]",
};

type AudienceSwitchProps = {
  /** What the pill sits under: Home, or one of the sides. */
  pillAudience: PillTarget;
  /** False for the first frames, so a side read after hydration jumps into place. */
  canSlide: boolean;
  /** "dark" is for the dark-hero pages: the active label turns white on the yellow pill. */
  tone?: "light" | "dark";
  onNavigate?: () => void;
};

/** The Home icon and Personal / Business / Merchant switch (Figma node 9039:10683). */
export default function AudienceSwitch({ pillAudience, canSlide, tone = "light", onNavigate }: AudienceSwitchProps) {
  // Same timing as the pill, so a label changes as the pill arrives under it.
  const timing = canSlide && "duration-200 ease-[var(--ease-in-out)]";
  const focusRing = "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#25205C]";

  return (
    <div className="relative inline-flex rounded-full bg-[#F0F0F0] p-1">
      <span
        aria-hidden
        className={cn(
          "pointer-events-none absolute inset-y-1 left-1 rounded-full bg-[#F9B004]",
          PILL[pillAudience],
          canSlide && "transition-[translate,width]",
          timing,
        )}
      />
      <Link
        href={ROUTES.home}
        onClick={onNavigate}
        aria-label="Home"
        aria-current={pillAudience === "home" ? "page" : undefined}
        className={cn(
          "relative z-10 inline-flex h-8 w-10 items-center justify-center rounded-full text-[#25205C] active:scale-[0.97]",
          focusRing,
          canSlide && "transition-[color,scale]",
          timing,
          pillAudience === "home" ? (tone === "dark" && "text-white") : "hover:text-[#1377BC]",
        )}
      >
        <House aria-hidden className="size-6" strokeWidth={1.5} />
      </Link>
      {SEGMENTS.map((segment) => {
        const isActive = segment.audience === pillAudience;
        return (
          <Link
            key={segment.audience}
            href={segment.href}
            onClick={onNavigate}
            className={cn(
              "relative z-10 inline-flex h-8 items-center justify-center gap-1.5 rounded-full text-base leading-4 text-[#25205C] active:scale-[0.97]",
              focusRing,
              segment.width,
              canSlide && "transition-[color,scale]",
              timing,
              isActive ? cn("font-semibold", tone === "dark" && "text-white") : "hover:text-[#1377BC]",
            )}
          >
            {segment.label}
          </Link>
        );
      })}
    </div>
  );
}
