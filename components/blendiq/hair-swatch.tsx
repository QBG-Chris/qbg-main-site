import Image from "next/image";
import hairSwatch from "@/public/blendiq/hair-swatch.webp";
import { cn } from "@/lib/utils";

/** The app's swatch of hair, in any color. The photo is gray, so the color goes under it and, for the highlights, over it. */
export default function HairSwatch({ color, className }: { color: string; className?: string }) {
  return (
    <span aria-hidden="true" className={cn("relative isolate block overflow-hidden", className)}>
      <span className={tintClass} style={{ backgroundColor: color }} />
      <Image src={hairSwatch} alt="" draggable={false} sizes="16rem" className="absolute inset-0 size-full object-cover mix-blend-hard-light brightness-95 contrast-125" />
      <span className={cn(tintClass, "opacity-75 mix-blend-color")} style={{ backgroundColor: color }} />
    </span>
  );
}
const tintClass = "absolute inset-0 transition-colors duration-500";

/** One swatch from a stylist's color chart: hair, with its name at the end that fans out. White in every theme. */
export function ChartSwatch({ name, color, className }: { name: string; color: string; className?: string }) {
  return (
    <span className={cn("flex flex-col rounded-xl bg-white p-1.5 text-[#2b1a12] shadow-lg ring-1 shadow-black/20 ring-black/10", className)}>
      <span className="grid h-9 shrink-0 place-items-center px-[8%] text-center text-[11px] leading-[1.1] font-extrabold text-balance">{name}</span>
      <HairSwatch color={color} className="min-h-0 flex-1 rounded-lg" />
    </span>
  );
}
