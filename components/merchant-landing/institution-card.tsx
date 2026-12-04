import Image from "next/image";
import Link from "next/link";
import { ArrowUpRightIcon } from "@/assets/icons";
import type { Institution } from "./content";

const cardClass =
  "group relative flex h-full flex-col overflow-hidden rounded-[24px] bg-[#F6F6F6] text-left focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#1377BC]";

function CardBody({ institution }: { institution: Institution }) {
  return (
    <>
      <div className="relative aspect-[386/312] w-full overflow-hidden">
        <Image
          src={institution.image.src}
          alt=""
          fill
          sizes="(min-width: 1280px) 386px, (min-width: 768px) 33vw, 100vw"
          className="object-cover transition-[scale] duration-500 ease-out group-hover:scale-[1.03]"
        />
        {/* Figma shows this badge on one card only; here it is the hover and focus state of every card. */}
        <span
          aria-hidden
          className="absolute top-[34px] left-[34px] flex size-12 items-center justify-center rounded-full bg-[#1377BC] opacity-0 transition-opacity duration-200 group-hover:opacity-100 group-focus-visible:opacity-100"
        >
          <Image src={ArrowUpRightIcon} alt="" width={20} height={20} />
        </span>
      </div>
      <div className="flex flex-col gap-2 px-6 pt-7 pb-6">
        <h3 className="text-xl leading-[25px] font-semibold text-[#1C1C1C]">{institution.title}</h3>
        <p className="text-lg leading-[28.8px] text-[#6A7280]">{institution.text}</p>
      </div>
    </>
  );
}

/** One "For Every Institution" card (Figma node 9034:10149). The whole card is the link. */
export default function InstitutionCard({ institution }: { institution: Institution }) {
  return (
    <Link href={institution.href} className={cardClass}>
      <CardBody institution={institution} />
    </Link>
  );
}
