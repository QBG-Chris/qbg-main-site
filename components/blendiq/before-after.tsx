"use client";

import { useState, type PointerEvent } from "react";
import type { StaticImageData } from "next/image";
import { cn } from "@/lib/utils";
import Comparison from "./comparison";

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
      <Comparison before={before} after={after} title={title} split={split}>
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
      </Comparison>
    </div>
  );
}
