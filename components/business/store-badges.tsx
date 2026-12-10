import Image from "next/image";
import { AppStoreBadgeIcon, PlayStoreBadgeIcon } from "@/assets/icons";
import { LINKS } from "@/lib/site-links";
import BusinessAction from "./business-action";
import { cn } from "@/lib/utils";

// Both badges share one height, as the store guidelines ask; widths follow
// each badge's own proportions. A badge without a store URL stays unclickable
// but keeps full colour: the official artwork faded to grey looks broken.
const BADGE = "h-10 w-auto lg:h-[52px]";
const ACTION = "rounded-[7px] disabled:opacity-100";

export default function StoreBadges({ className }: { className?: string }) {
  return (
    <div className={cn("flex flex-wrap items-center justify-center gap-3 lg:gap-4", className)}>
      <BusinessAction link={LINKS.googlePlay} aria-label="Get Syka on Google Play" className={ACTION}>
        <Image src={PlayStoreBadgeIcon} alt="Get it on Google Play" className={BADGE} />
      </BusinessAction>
      <BusinessAction link={LINKS.appStore} aria-label="Download Syka on the App Store" className={ACTION}>
        <Image src={AppStoreBadgeIcon} alt="Download on the App Store" className={BADGE} />
      </BusinessAction>
    </div>
  );
}
