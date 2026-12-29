import Link from "next/link";
import { PlanCheckout } from "@/components/checkout/plan-checkout";
import { Button } from "@/components/ui/button";
import { isAuthConfigured } from "@/lib/auth";
import { getBillingAccount } from "@/lib/billing";
import { checkoutPath, isPaidPlan, offersYearly, PLANS, salonCovers, type PlanOption } from "@/lib/plan";
import { PlanChoice } from "./plan-choice";

export default async function CheckoutPage({ searchParams }: {
  searchParams: Promise<{ plan?: string | string[]; every?: string | string[] }>;
}) {
  const asked = await searchParams;
  const option: PlanOption = {
    // The BlendIQ app opens this with the plan someone chose there. Older versions only sell Pro.
    plan: isPaidPlan(asked.plan) ? asked.plan : "pro",
    every: asked.every === "year" && offersYearly() ? "year" : "month",
  };
  const path = checkoutPath(option);
  const billing = await getBillingAccount();
  return (
    <PlanChoice {...option}>
      {!isAuthConfigured() ? (
        <p role="alert">Checkout is temporarily unavailable.</p>
      ) : !billing ? (
        <Button size="lg" className="w-full rounded-full" asChild>
          <Link href={`/sign-in?next=${encodeURIComponent(path)}`}>Sign in to subscribe</Link>
        </Button>
      ) : billing.hasSubscription ? (
        <Button size="lg" className="w-full rounded-full" asChild>
          <Link href="/account/billing">Change your plan</Link>
        </Button>
      ) : billing.paidBy && salonCovers(billing.paidBy, option.plan) ? (
        <p role="status" className="rounded-xl bg-muted p-4 text-center">
          {billing.paidBy.name} pays for your BlendIQ {PLANS[billing.paidBy.plan ?? "pro"].name}, so there’s nothing to buy.
        </p>
      ) : (
        // A checkout that's open is for the plan it was opened with.
        <PlanCheckout key={path} {...option} />
      )}
    </PlanChoice>
  );
}
