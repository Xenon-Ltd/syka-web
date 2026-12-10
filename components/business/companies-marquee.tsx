import {
  PartnerBridge,
  PartnerEchoMoney,
  PartnerLevl,
  PartnerMural,
  PartnerOnramp,
  PartnerOwlTing,
  PartnerTransFi,
  PartnerSwipelux,
  PartnerWorkesAppzIcon,
} from "@/assets/images";
import Image, { type StaticImageData } from "next/image";

// Company logo strip used on the business page and every product page
// (Figma node 7950:10270). The partner list and its order follow Figma node
// 9102:10094 ("Current partners").
// Sizes are the desktop values from Figma, multiplied by --logo-scale so the
// strip shrinks on smaller screens. It loops endlessly: the set renders four
// times and the track slides by half its width (the `marquee` keyframe in
// globals.css). Four copies keep that half wider than the strip, which a
// single set of these few logos is not between the md and xl breakpoints.

type Logo = {
  name: string;
  image: StaticImageData;
  /** Box size in px at desktop scale. */
  width: number;
  height: number;
  /** Figma's crop of the source image inside the box, in % of the box. */
  crop: { width: number; height: number; left: number; top: number };
};

type Partner = Logo | { name: "WorkesAppz" };

const PARTNERS: Partner[] = [
  // Bridge, Echo Money and TransFi files are trimmed to the logo edge, so they
  // need no crop. Heights are set by eye to match the other logos' weight.
  { name: "Bridge", image: PartnerBridge, width: 190, height: 52, crop: { width: 100, height: 100, left: 0, top: 0 } },
  // Onramp, Levl and Mural: the crop is Figma's, from the full source image.
  { name: "Onramp.money", image: PartnerOnramp, width: 172, height: 55, crop: { width: 115.94, height: 366.97, left: -8.12, top: -126.61 } },
  { name: "Echo Money", image: PartnerEchoMoney, width: 247, height: 34, crop: { width: 100, height: 100, left: 0, top: 0 } },
  { name: "OwlTing", image: PartnerOwlTing, width: 253, height: 73, crop: { width: 125.79, height: 264.36, left: -12.05, top: -77.09 } },
  { name: "WorkesAppz" },
  { name: "Swipelux", image: PartnerSwipelux, width: 277, height: 66, crop: { width: 109.5, height: 457, left: -5.58, top: -172.43 } },
  { name: "Levl", image: PartnerLevl, width: 153, height: 55, crop: { width: 100, height: 139.34, left: 0, top: -20.85 } },
  { name: "Mural", image: PartnerMural, width: 288, height: 55, crop: { width: 130.96, height: 558.89, left: -16.7, top: -232.67 } },
  { name: "TransFi", image: PartnerTransFi, width: 222, height: 42, crop: { width: 100, height: 100, left: 0, top: 0 } },
];

const GAP = 82;
const COPIES = 4;

const scaled = (n: number) => `calc(${n}px * var(--logo-scale))`;

function CroppedLogo({ logo, decorative }: { logo: Logo; decorative: boolean }) {
  const { crop } = logo;
  return (
    <div
      className="relative shrink-0 overflow-hidden"
      style={{ width: scaled(logo.width), height: scaled(logo.height), marginRight: scaled(GAP) }}
    >
      <Image
        src={logo.image}
        alt={decorative ? "" : logo.name}
        sizes={`${Math.ceil((logo.width * crop.width) / 100)}px`}
        className="absolute max-w-none"
        style={{ width: `${crop.width}%`, height: `${crop.height}%`, left: `${crop.left}%`, top: `${crop.top}%` }}
      />
    </div>
  );
}

// WorkesAppz Payments is only supplied as an icon, so the name is live text,
// laid out like Mary Health.
function WorkesAppzLogo({ decorative }: { decorative: boolean }) {
  return (
    <div className="flex shrink-0 items-center" style={{ gap: scaled(12.549), marginRight: scaled(GAP) }}>
      <div className="relative shrink-0" style={{ width: scaled(61.9), height: scaled(44) }}>
        <Image src={PartnerWorkesAppzIcon} alt="" fill sizes="62px" className="object-contain mix-blend-multiply" />
      </div>
      <p
        aria-hidden={decorative || undefined}
        className="font-poppins font-semibold whitespace-nowrap text-black"
        style={{ fontSize: scaled(23.425), lineHeight: scaled(26.771) }}
      >
        WorkesAppz
        <br />
        Payments
      </p>
    </div>
  );
}

function LogoSet({ decorative }: { decorative: boolean }) {
  return (
    <div aria-hidden={decorative || undefined} className="flex shrink-0 items-center">
      {PARTNERS.map((partner) =>
        "image" in partner ? (
          <CroppedLogo key={partner.name} logo={partner} decorative={decorative} />
        ) : (
          <WorkesAppzLogo key={partner.name} decorative={decorative} />
        ),
      )}
    </div>
  );
}

export default function CompaniesMarquee() {
  return (
    <div
      aria-label="Trusted by these companies"
      className="group flex h-[72px] w-full max-w-[1123px] items-center overflow-hidden rounded-[32px] bg-[#f4f4f4] [--logo-scale:0.6] md:h-[88px] md:[--logo-scale:0.8] xl:h-[100px] xl:[--logo-scale:1]"
    >
      {/* 80s over two sets keeps the speed of the old 40s over one. The
          animated track is its own stacking context, so it repeats the strip's
          grey for the WorkesAppz icon's multiply blend to hide its white box. */}
      <div className="flex w-max animate-[marquee_80s_linear_infinite] bg-[#f4f4f4] group-hover:[animation-play-state:paused]">
        {Array.from({ length: COPIES }, (_, i) => (
          <LogoSet key={i} decorative={i > 0} />
        ))}
      </div>
    </div>
  );
}
