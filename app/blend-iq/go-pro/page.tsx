import Link from "next/link";
import { PlanCheckout } from "@/components/checkout/plan-checkout";
import { Button } from "@/components/ui/button";
import { isAuthConfigured } from "@/lib/auth";
import { getBillingAccount } from "@/lib/billing";
import {
  checkoutPath, describeGiven, givenCovers, isPaidPlan, offersYearly, salonCovers, type PlanOption,
} from "@/lib/plan";
import { managesPeople } from "@/lib/organization-roles";
import { getMyTeam } from "@/lib/organizations";
import { sectionPath } from "@/lib/salon-sections";
import { PlanChoice } from "./plan-choice";

/** Teams is for a salon, so it's turned on under that salon's Billing. */
async function ChooseSalon() {
  const mine = (await getMyTeam()).teams.filter(({ role }) => managesPeople(role));
  const without = mine.filter(({ has_teams: has }) => !has);
  return (
    <div className="space-y-3">
      {without.map(({ organization_id: id, name }) => (
        <Button key={id} size="lg" className="h-auto min-h-11 w-full rounded-full py-2 whitespace-normal" asChild>
          <Link href={sectionPath(id, "billing")}>Turn on Teams for {name || "your salon"}</Link>
        </Button>
      ))}
      {mine.length > without.length && !without.length && (
        <p role="status" className="rounded-xl bg-muted p-4 text-center">
          {mine.length === 1 ? `${mine[0].name || "Your salon"} already has Teams.` : "Your salons already have Teams."}
        </p>
      )}
      <Button size="lg" variant={mine.length ? "outline" : "default"} className="w-full rounded-full" asChild>
        <Link href="/account/organizations/new">{mine.length ? "Create another salon" : "Create your salon"}</Link>
      </Button>
      {!mine.length && <p className="text-center text-sm text-muted-foreground">You name your salon first, and then choose how to pay. Nothing is charged before that.</p>}
    </div>
  );
}

export default async function CheckoutPage({ searchParams }: {
  searchParams: Promise<{ plan?: string | string[]; every?: string | string[] }>;
}) {
  const asked = await searchParams;
  const option: PlanOption = {
    // The BlendIQ app opens this with the plan someone chose there. Older versions can ask for Plus, which is part of Pro now.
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
          <Link href={`/sign-in?next=${encodeURIComponent(path)}`}>{option.plan === "teams" ? "Sign in to start" : "Sign in to subscribe"}</Link>
        </Button>
      ) : option.plan === "teams" ? (
        <ChooseSalon />
      ) : billing.hasSubscription ? (
        <Button size="lg" className="w-full rounded-full" asChild>
          <Link href="/account/billing">You have Pro. See your plan</Link>
        </Button>
      ) : billing.paidBy && salonCovers(billing.paidBy) ? (
        <p role="status" className="rounded-xl bg-muted p-4 text-center">
          {billing.paidBy.name} covers your BlendIQ, with everything in Pro, so there’s nothing to buy.
        </p>
      ) : billing.given && givenCovers(billing.given) ? (
        <p role="status" className="rounded-xl bg-muted p-4 text-center">{describeGiven(billing.given)} There’s nothing to buy.</p>
      ) : (
        <>
          {billing.given && (
            <p className="mb-4 rounded-xl bg-muted p-4 text-sm">
              {describeGiven(billing.given)} A plan you buy now starts and is charged today, and replaces that one.
            </p>
          )}
          {/* A checkout that's open is for the plan it was opened with. */}
          <PlanCheckout key={path} {...option} />
        </>
      )}
    </PlanChoice>
  );
}
