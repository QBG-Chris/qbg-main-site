import type { ReactNode } from "react";
import { Libre_Franklin } from "next/font/google";
import Image from "next/image";
import { Check, CreditCard, Plus } from "lucide-react";
import PlayWhenSeen from "@/components/motion/play-when-seen";
import { cn } from "@/lib/utils";
import blendiqIcon from "@/public/email/auth/blendiq-icon.png";

/** The closest free font to Square's own. */
const squareFont = Libre_Franklin({ subsets: ["latin"], weight: "600", preload: false });

/**
 * Stripe's own icon and wordmark, from stripe.com/newsroom/information. Its rules (stripe.com/legal/marks) don't allow
 * redrawing either one, and the wordmark can only be slate, blurple or, on a dark background, white.
 */
function StripeLogo() {
  return (
    <span className="flex items-center gap-2.5 sm:gap-3">
      <svg viewBox="0 0 512 512" className="size-9 shrink-0 sm:size-10">
        <rect width="512" height="512" rx="64" fill="#533AFD" />
        <path fill="#fff" d="M120 392L392 334.317V120L120 178.357V392Z" />
      </svg>
      <svg viewBox="0 0 60 25" className="h-7.5 fill-[#0a2540] sm:h-8.5 dark:fill-white">
        <path
          fillRule="evenodd"
          d="M59.64 14.28h-8.06c.19 1.93 1.6 2.55 3.2 2.55 1.64 0 2.96-.37 4.05-.95v3.32a8.33 8.33 0 0 1-4.56 1.1c-4.01 0-6.83-2.5-6.83-7.48 0-4.19 2.39-7.52 6.3-7.52 3.92 0 5.96 3.28 5.96 7.5 0 .4-.04 1.26-.06 1.48zm-5.92-5.62c-1.03 0-2.17.73-2.17 2.58h4.25c0-1.85-1.07-2.58-2.08-2.58zM40.95 20.3c-1.44 0-2.32-.6-2.9-1.04l-.02 4.63-4.12.87V5.57h3.76l.08 1.02a4.7 4.7 0 0 1 3.23-1.29c2.9 0 5.62 2.6 5.62 7.4 0 5.23-2.7 7.6-5.65 7.6zM40 8.95c-.95 0-1.54.34-1.97.81l.02 6.12c.4.44.98.78 1.95.78 1.52 0 2.54-1.65 2.54-3.87 0-2.15-1.04-3.84-2.54-3.84zM28.24 5.57h4.13v14.44h-4.13V5.57zm0-4.7L32.37 0v3.36l-4.13.88V.88zm-4.32 9.35v9.79H19.8V5.57h3.7l.12 1.22c1-1.77 3.07-1.41 3.62-1.22v3.79c-.52-.17-2.29-.43-3.32.86zm-8.55 4.72c0 2.43 2.6 1.68 3.12 1.46v3.36c-.55.3-1.54.54-2.89.54a4.15 4.15 0 0 1-4.27-4.24l.01-13.17 4.02-.86v3.54h3.14V9.1h-3.13v5.85zm-4.91.7c0 2.97-2.31 4.66-5.73 4.66a11.2 11.2 0 0 1-4.46-.93v-3.93c1.38.75 3.1 1.31 4.46 1.31.92 0 1.53-.24 1.53-1C6.26 13.77 0 14.51 0 9.95 0 7.04 2.28 5.3 5.62 5.3c1.36 0 2.72.2 4.09.75v3.88a9.23 9.23 0 0 0-4.1-1.06c-.86 0-1.44.25-1.44.9 0 1.85 6.29.97 6.29 5.88z"
        />
      </svg>
    </span>
  );
}

/**
 * Square's name in text, beside a plain card icon that holds the place of Square's own until Square gives permission to use
 * it. Its logo for partners always says “Built with Square”.
 */
function SquareName() {
  return (
    <span className="flex items-center gap-2.5 sm:gap-3">
      <span className="grid size-9 shrink-0 place-items-center rounded-[12.5%] bg-muted text-muted-foreground sm:size-10">
        <CreditCard className="size-5 sm:size-5.5" />
      </span>
      <span className={cn(squareFont.className, "text-[1.75rem] leading-none tracking-[-0.03em] max-[22.5rem]:text-[1.375rem] sm:text-[2rem]")}>Square</span>
    </span>
  );
}

/** From BlendIQ to each account, in the space between them. */
const wires = ["M0 50C55 50 45 22 100 22", "M0 50C55 50 45 78 100 78"];

function Wires({ className }: { className: string }) {
  return (
    <svg viewBox="0 0 100 100" preserveAspectRatio="none" fill="none" className={cn("absolute inset-0 size-full", className)}>
      {wires.map((wire) => <path key={wire} d={wire} vectorEffect="non-scaling-stroke" />)}
    </svg>
  );
}

function Account({ isSecond, children }: { isSecond?: boolean; children: ReactNode }) {
  return (
    <div
      className={cn(
        "flex h-22 translate-x-3 items-center justify-between gap-2 rounded-2xl border border-border bg-card px-4.5 text-card-foreground shadow-lg shadow-black/5 transition duration-600 ease-pop live:translate-x-0 max-[22.5rem]:px-3.5 sm:px-6",
        isSecond && "live:delay-200",
      )}
    >
      {children}
      <span className={cn("relative grid size-8 shrink-0 place-items-center rounded-full border border-border text-muted-foreground", isSecond ? "[--linked:1000ms]" : "[--linked:750ms]")}>
        <Plus className="size-4" />
        <span className="absolute -inset-px grid scale-0 place-items-center rounded-full bg-primary text-primary-foreground transition-[scale] duration-500 ease-pop live:scale-100 live:delay-(--linked)">
          <Check className="size-4.5" />
        </span>
      </span>
    </div>
  );
}

/** A Stripe and a Square account being linked to BlendIQ. */
export default function PaymentProviders({ className }: { className?: string }) {
  return (
    <PlayWhenSeen className={cn("grid grid-cols-[auto_minmax(2rem,1fr)_minmax(0,17rem)] items-center sm:grid-cols-[auto_minmax(4rem,1fr)_minmax(0,19rem)]", className)}>
      <Image src={blendiqIcon} alt="" className="size-18 max-[22.5rem]:size-14 sm:size-24" />
      <div className="relative self-stretch">
        <Wires className="stroke-foreground/25 stroke-2 [stroke-dasharray:2_6] [stroke-linecap:round]" />
        <Wires className="stroke-primary stroke-[2.5] transition-[clip-path] duration-800 ease-in-out [clip-path:inset(0_100%_0_0)] live:[clip-path:inset(0_0_0_0)] live:delay-200" />
      </div>
      <div className="space-y-5">
        <Account><StripeLogo /></Account>
        <Account isSecond><SquareName /></Account>
      </div>
    </PlayWhenSeen>
  );
}
