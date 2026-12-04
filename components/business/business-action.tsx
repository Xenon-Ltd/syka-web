import type { ReactNode } from "react";
import Link from "next/link";
import { linkState, type SiteLink } from "@/lib/site-links";
import { cn } from "@/lib/utils";

type BusinessActionProps = {
  /** A page on this site, or any fixed destination. */
  href?: string;
  /** An entry from LINKS: off links render disabled or not at all, as the entry says. */
  link?: SiteLink;
  children: ReactNode;
  className?: string;
  "aria-label"?: string;
  /** Shown beside the label while there's no destination; null hides it (tight spaces). */
  unavailableLabel?: string | null;
};

export default function BusinessAction({ href: fixedHref, link, children, className, unavailableLabel = null, ...props }: BusinessActionProps) {
  const state = link ? linkState(link) : fixedHref ? "live" : "disabled";
  if (state === "hidden") return null;
  const href = state === "live" ? (link?.href ?? fixedHref) : undefined;

  const styles = cn(
    "inline-flex items-center justify-center transition-[color,background-color,border-color,scale] duration-150 ease-out active:scale-[0.97] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-current",
    className,
  );

  if (!href) {
    return (
      <button
        type="button"
        disabled
        aria-disabled="true"
        className={cn(styles, "cursor-not-allowed gap-2 opacity-75 active:scale-100")}
        title={unavailableLabel ?? undefined}
        {...props}
      >
        {children}
        {/* Says why it can't be pressed; a faded button alone reads as broken. */}
        {unavailableLabel && (
          <span className="rounded-full bg-black/15 px-2 py-0.5 text-[11px] leading-4 font-semibold tracking-wide uppercase">
            {unavailableLabel}
          </span>
        )}
      </button>
    );
  }

  return <Link href={href} className={styles} {...props}>{children}</Link>;
}
