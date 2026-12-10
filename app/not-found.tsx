import Image from "next/image";
import Link from "next/link";
import { WavyBackgroundDesign } from "@/assets/images";
import HeroGlobe from "@/components/business/hero-globe";
import Header from "@/components/layout/header";
import { ROUTES } from "@/lib/site-links";

const buttonBase =
  "inline-flex min-h-12 items-center justify-center rounded-lg px-6 py-3 text-sm font-semibold leading-5 transition-colors focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-xenon-sky";

// --globe is the square size of the globe's box; its sphere is ~0.85 of that.
// The box hangs below the section (bottom: -0.47 × --globe), so the section's
// bottom edge cuts the sphere into a half globe.
const GLOBE_SIZE = "[--globe:220vw] sm:[--globe:150vw] lg:[--globe:min(1600px,135vw)]";

/**
 * The 404 page: the dark hero used on Business and Merchant (navy fading into
 * the purple wavy background) with a half globe rising from the bottom.
 * data-not-found hides the layout's light header (see globals.css); this page
 * renders its own dark one.
 */
export default function NotFound() {
  return (
    <main
      data-not-found
      className={`relative isolate flex min-h-[max(780px,100svh)] lg:min-h-[max(880px,100svh)] flex-col overflow-hidden bg-xenon-primary ${GLOBE_SIZE}`}
    >
      <Image
        src={WavyBackgroundDesign}
        alt=""
        aria-hidden
        fill
        sizes="100vw"
        className="pointer-events-none -z-20 object-cover select-none"
      />
      <div
        aria-hidden
        className="absolute inset-0 -z-10 bg-[linear-gradient(180deg,#0a1628_0%,#0a1628_45%,rgba(10,22,40,0)_100%)]"
      />

      <Header tone="dark" />

      <div className="relative z-10 mx-auto flex max-w-[837px] flex-col items-center px-5 pt-10 text-center sm:px-6 md:pt-16 lg:pt-20">
        <p className="text-[40px] leading-none font-bold text-xenon-sky md:text-[56px]">404</p>
        <h1 className="mt-4 text-[40px] leading-[1.1] font-bold text-white md:text-[54px] xl:text-[62px] xl:leading-[80.6px]">
          We couldn&apos;t find that page
        </h1>
        <p className="mt-6 max-w-[547px] text-lg leading-[29px] text-white">
          The link may be broken, or the page may have moved. Head back to the homepage to keep exploring Syka.
        </p>
        <div className="mt-8 flex flex-col items-center justify-center gap-4 sm:flex-row">
          <Link href={ROUTES.home} className={`${buttonBase} bg-xenon-brand text-white hover:bg-xenon-600`}>
            Go to homepage
          </Link>
          <Link
            href={ROUTES.business}
            className={`${buttonBase} border border-[#D0ECFF] bg-[#0a1628]/60 text-xenon-sky hover:bg-[#13213a]`}
          >
            Syka for Business
          </Link>
          <Link href={ROUTES.support} className={`${buttonBase} text-xenon-sky hover:bg-white/10`}>
            Get help
          </Link>
        </div>
      </div>

      <HeroGlobe
        framing="full"
        className="pointer-events-none absolute bottom-[calc(var(--globe)*-0.67)] left-1/2 lg:bottom-[calc(var(--globe)*-0.73)] -z-[5] aspect-square w-[var(--globe)] max-w-none -translate-x-1/2"
      />
    </main>
  );
}
