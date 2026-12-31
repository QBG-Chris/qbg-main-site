import type { CSSProperties, ReactNode } from "react";
import { cn } from "@/lib/utils";

/** The box of client cards from a salon's front desk. It's paper and wood in every theme. */

const paper = "border border-[#dccbb3] bg-[#fffaf1]";

/** A card with a name on its tab. Whatever's written on the card goes under it. */
export function PaperCard({ place, tab, tabClassName, className, style, children }: {
  /** Counted from the back of the box. */
  place: number;
  tab: ReactNode;
  tabClassName?: string;
  className?: string;
  style?: CSSProperties;
  children?: ReactNode;
}) {
  return (
    <span style={style} className={cn("block text-left text-[#33241a]", className)}>
      <span
        className={cn(
          "relative z-1 -mb-px flex h-9.5 w-(--tab) items-center gap-1.5 rounded-t-[10px] border-b-0! px-2.5 text-[13px] font-bold transition-colors duration-300 [--tab:54%] xl:px-3 xl:text-sm xl:[--tab:50%]",
          paper, tabClassName,
        )}
        // On the left, in the middle or on the right, so the names behind it stay in sight.
        style={{ left: `calc((100% - var(--tab)) * ${(place % 3) / 2})` }}
      >
        {tab}
      </span>
      <span className={cn("block h-60 rounded-t-[10px] shadow-[0_-4px_10px_-2px_rgb(0_0_0/0.18)]", paper)}>{children}</span>
    </span>
  );
}

/** The front of the box, which the cards stand behind. */
export function BoxFront({ className, children }: { className?: string; children?: ReactNode }) {
  return (
    <div
      className={cn(
        "absolute inset-x-0 bottom-0 z-2 rounded-t-md rounded-b-2xl border-t-2 border-[#dcb58c] bg-[repeating-linear-gradient(178deg,rgb(255_255_255/5%)_0_2px,transparent_2px_9px,rgb(0_0_0/5%)_9px_11px,transparent_11px_19px),linear-gradient(#c4935f,#9d6d42)] shadow-[0_-8px_16px_-6px_rgb(0_0_0/0.35),0_18px_30px_-12px_rgb(0_0_0/0.5)]",
        className,
      )}
    >
      {children}
    </div>
  );
}

/** What shows of the inside of the box, on either side of the cards. */
export const boxInsideClass = "absolute inset-x-0 bottom-4 rounded-t-lg bg-linear-to-b from-[#6f4a2c] to-[#4b311c]";
