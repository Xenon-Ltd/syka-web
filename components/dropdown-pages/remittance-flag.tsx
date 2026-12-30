import Image from "next/image";

// The flag files include the flag's soft shadow, which hangs outside its 80px circle.
const CIRCLE = 80;
const SHADOW = { left: -58.25, top: -49.2, width: 196.5, height: 196.5 };
const FLAG_BOX: Record<string, typeof SHADOW> = {
  ...Object.fromEntries(["gh", "ug", "rw", "et", "bw"].map((code) => [code, { ...SHADOW, top: -45.2, height: 188.5 }])),
  cd: { left: -54.6, top: -45.6, width: 189.3, height: 189.3 },
};

/** A round flag from `public/remittance/flags`, `size` pixels wide without its shadow. */
export default function RemittanceFlag({ code, size = CIRCLE }: { code: string; size?: number }) {
  const scale = size / CIRCLE;
  const box = FLAG_BOX[code] ?? SHADOW;
  const [left, top, width, height] = [box.left, box.top, box.width, box.height].map((value) => value * scale);
  return (
    <span className="pointer-events-none relative block shrink-0" style={{ width: size, height: size }}>
      <Image
        src={`/remittance/flags/${code}.svg`}
        alt=""
        width={Math.round(width)}
        height={Math.round(height)}
        className="absolute max-w-none"
        style={{ left, top, width, height }}
      />
    </span>
  );
}
