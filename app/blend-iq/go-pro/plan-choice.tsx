import type { ReactNode } from "react";
import Image from "next/image";
import Link from "next/link";
import { Check } from "lucide-react";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import {
  BILLING_PERIODS, checkoutPath, offersYearly, PAID_PLANS, PLANS, priceOf, seatPriceOf, yearlySaving, type PlanOption,
} from "@/lib/plan";
import { cn } from "@/lib/utils";
import blendiqIcon from "@/public/email/auth/blendiq-icon.png";

/** Links that work like a switch. Each opens this page with another choice made. */
function Choices({ label, options }: { label: string; options: { href: string; chosen: boolean; content: ReactNode }[] }) {
  return (
    <nav aria-label={label} className="grid grid-cols-2 gap-2 rounded-2xl bg-muted p-1.5">
      {options.map(({ href, chosen, content }) => (
        <Link
          key={href}
          href={href}
          replace
          scroll={false}
          aria-current={chosen ? "true" : undefined}
          className={cn(
            "flex items-center justify-center rounded-xl px-3 py-2.5 text-center text-sm font-semibold outline-none focus-visible:ring-3 focus-visible:ring-ring/50",
            chosen ? "bg-background text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground",
          )}
        >
          <span>{content}</span>
        </Link>
      ))}
    </nav>
  );
}

/** The paid plans, one of them chosen, above the action that fits this visitor. */
export function PlanChoice({ plan, every, children }: PlanOption & { children: ReactNode }) {
  const saving = yearlySaving(plan);
  return (
    <main className="qbg-container qbg-section min-h-[75vh]">
      <Card className="mx-auto rounded-3xl max-w-2xl border-primary/20 shadow-2xl shadow-primary/10">
        <CardHeader className="justify-items-center text-center">
          <Image
            src={blendiqIcon}
            alt=""
            className="mb-3 size-18"
            loading="eager"
          />
          <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">BlendIQ {PLANS[plan].name}</h1>
          <p className="mt-3 text-3xl font-bold tabular-nums">
            {priceOf({ plan, every })} <span className="text-base font-normal text-muted-foreground">/ {every}</span>
          </p>
          {plan === "teams" && (
            <p className="mt-1 text-sm text-muted-foreground">+ {seatPriceOf(every)} a {every} for each extra bookable team member</p>
          )}
        </CardHeader>
        <CardContent>
          <div className="mb-6 space-y-3">
            <Choices
              label="Plans"
              options={PAID_PLANS.map((option) => ({
                href: checkoutPath({ plan: option, every }),
                chosen: option === plan,
                content: (
                  <>{PLANS[option].name} <span className="font-normal tabular-nums">{priceOf({ plan: option, every })}</span></>
                ),
              }))}
            />
            {offersYearly() && (
              <Choices
                label="How often you pay"
                options={BILLING_PERIODS.map((option) => ({
                  href: checkoutPath({ plan, every: option }),
                  chosen: option === every,
                  content: option === "month" ? "Pay monthly" : (
                    <>Pay yearly{saving && <span className="block text-xs font-normal tabular-nums">Save {saving} a year</span>}</>
                  ),
                }))}
              />
            )}
          </div>
          <ul className="grid gap-3 sm:grid-cols-2">
            {PLANS[plan].features.map((feature) => (
              <li key={feature} className="flex items-center gap-3 rounded-xl bg-muted p-3 text-sm">
                <Check aria-hidden className="size-4 shrink-0 text-primary" />
                {feature}
              </li>
            ))}
          </ul>
          <div className="mt-8">
            {children}
          </div>
        </CardContent>
      </Card>
    </main>
  );
}
