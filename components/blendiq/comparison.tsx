import type { ReactNode } from "react";
import Image, { type StaticImageData } from "next/image";
import { ChevronsLeftRight } from "lucide-react";
import { cn } from "@/lib/utils";

const labelClass = "pointer-events-none absolute top-3 rounded-full bg-black/60 px-2.5 py-1 text-[11px] font-semibold text-white transition-opacity";

/**
 * A before and after with a line between them, `split` percent of the way across. It goes in something
 * that's `relative overflow-hidden`. What moves the line, if anything does, is its child.
 */
export default function Comparison({ before, after, title, split = 50, children }: {
  before: StaticImageData;
  after: StaticImageData;
  /** Empty in a picture that's described as a whole. */
  title: string;
  split?: number;
  children?: ReactNode;
}) {
  return (
    <>
      <Image src={before} alt={title && `Before: ${title}`} draggable={false} sizes="20rem" className="absolute inset-0 size-full object-cover" />
      <Image
        src={after}
        alt={title && `After: ${title}`}
        draggable={false}
        sizes="20rem"
        className="absolute inset-0 size-full object-cover"
        style={{ clipPath: `inset(0 0 0 ${split}%)` }}
      />
      <span aria-hidden="true" className={cn(labelClass, "left-3", split < 30 && "opacity-0")}>Before</span>
      <span aria-hidden="true" className={cn(labelClass, "right-3", split > 70 && "opacity-0")}>After</span>
      {children}
      <span
        aria-hidden="true"
        style={{ left: `${split}%` }}
        className="pointer-events-none absolute inset-y-0 w-0.5 -translate-x-1/2 bg-white shadow-[0_0_6px_rgb(0_0_0/0.5)] peer-focus-visible:*:outline-3 peer-focus-visible:*:outline-ring"
      >
        <span className="absolute top-1/2 left-1/2 grid size-9 -translate-1/2 place-items-center rounded-full bg-white text-black shadow-md">
          <ChevronsLeftRight className="size-4.5" />
        </span>
      </span>
    </>
  );
}
