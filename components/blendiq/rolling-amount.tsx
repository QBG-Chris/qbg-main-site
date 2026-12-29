import type { CSSProperties } from "react";
import { cn } from "@/lib/utils";
import { dollars } from "./finance-month";

/** Dollars whose digits roll to the next amount, as in the app. On a card they roll to `live` while it plays. */
export default function RollingAmount({ amount, live = amount, className }: { amount: number; live?: number; className?: string }) {
  const text = dollars(amount);
  const liveText = dollars(live);
  return (
    <span className={cn("relative inline-flex tabular-nums", className)}>
      <span className="sr-only">{text}</span>
      {[...text].map((character, index) => {
        // Counted from the cents, so each digit keeps its place when another goes in front.
        const place = text.length - index;
        return /\d/.test(character) ? (
          <span
            key={place}
            aria-hidden="true"
            className="blendiq-digit [--at:var(--digit)] live:[--at:var(--live-digit)]"
            style={{ "--digit": character, "--live-digit": liveText[index] } as CSSProperties}
          />
        ) : <span key={place} aria-hidden="true">{character}</span>;
      })}
    </span>
  );
}
