"use client";

import { useState, type PointerEvent } from "react";
import Image, { type StaticImageData } from "next/image";
import { ChevronsLeftRight } from "lucide-react";
import { cn } from "@/lib/utils";

const labelClass = "pointer-events-none absolute top-3 rounded-full bg-black/60 px-2.5 py-1 text-[11px] font-semibold text-white transition-opacity";

/**
 * A before and after with a line between them to drag, as on the booking site (its
 * components/before-after.tsx). The slider underneath is for keyboards and screen readers.
 */
export default function BeforeAfter({ before, after, title, className }: {
  before: StaticImageData;
  after: StaticImageData;
  title: string;
  className?: string;
}) {
  const [split, setSplit] = useState(50);

  function drag(event: PointerEvent<HTMLDivElement>) {
    // A mouse that's only passing over doesn't move the line.
    if (event.type === "pointermove" && !event.currentTarget.hasPointerCapture(event.pointerId)) return;
    const { left, width } = event.currentTarget.getBoundingClientRect();
    setSplit(Math.round(Math.min(1, Math.max(0, (event.clientX - left) / width)) * 100));
  }

  return (
    <div
      onPointerDown={(event) => {
        if (event.button !== 0) return;
        event.currentTarget.setPointerCapture(event.pointerId);
        drag(event);
      }}
      onPointerMove={drag}
      className={cn("relative cursor-ew-resize touch-pan-y overflow-hidden select-none", className)}
    >
      <Image src={before} alt={`Before: ${title}`} draggable={false} sizes="20rem" className="absolute inset-0 size-full object-cover" />
      <Image
        src={after}
        alt={`After: ${title}`}
        draggable={false}
        sizes="20rem"
        className="absolute inset-0 size-full object-cover"
        style={{ clipPath: `inset(0 0 0 ${split}%)` }}
      />
      <span aria-hidden="true" className={cn(labelClass, "left-3", split < 30 && "opacity-0")}>Before</span>
      <span aria-hidden="true" className={cn(labelClass, "right-3", split > 70 && "opacity-0")}>After</span>
      <input
        type="range"
        min={0}
        max={100}
        step={5}
        value={split}
        onChange={(event) => setSplit(event.currentTarget.valueAsNumber)}
        aria-label={`Compare before and after: ${title}`}
        aria-valuetext={`${split}% before, ${100 - split}% after`}
        className="peer pointer-events-none absolute inset-0 size-full opacity-0"
      />
      <span
        aria-hidden="true"
        style={{ left: `${split}%` }}
        className="pointer-events-none absolute inset-y-0 w-0.5 -translate-x-1/2 bg-white shadow-[0_0_6px_rgb(0_0_0/0.5)] peer-focus-visible:*:outline-3 peer-focus-visible:*:outline-ring"
      >
        <span className="absolute top-1/2 left-1/2 grid size-9 -translate-1/2 place-items-center rounded-full bg-white text-black shadow-md">
          <ChevronsLeftRight className="size-4.5" />
        </span>
      </span>
    </div>
  );
}
