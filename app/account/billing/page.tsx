import type { Metadata } from "next";
import Link from "next/link";
import { BillingManager } from "@/components/billing/billing-manager";
import { Button } from "@/components/ui/button";
import { requireUser } from "@/lib/auth";
import { getBillingAccount, type GivenPlan, type PaidBy } from "@/lib/billing";
import { describeGiven, givenCovers, PLANS, salonCovers } from "@/lib/plan";
import { getBillingOverview } from "@/lib/self-service-billing";

export const metadata: Metadata = { title: "BlendIQ plan" };

const day = new Intl.DateTimeFormat("en-US", { dateStyle: "long", timeZone: "America/Chicago" });

/** Who pays when it isn't them. */
function SalonPays({ paidBy: { name, endsAt } }: { paidBy: PaidBy }) {
  return (
    <section className="rounded-xl border border-primary/25 bg-primary/5 p-4 sm:p-5">
      <h2 className="font-semibold wrap-anywhere">{name} covers your BlendIQ</h2>
      <p className="mt-1 text-sm text-muted-foreground">
        {endsAt
          ? `You have everything in Pro until ${day.format(new Date(endsAt))}, when the salon’s Teams ends. Choose a plan of your own to keep what isn’t on Free.`
          : "You have everything in Pro, with nothing to pay. It lasts while you’re on the team and the salon has Teams."}
      </p>
    </section>
  );
}

/** A plan they have without paying for it. */
function Given({ given }: { given: GivenPlan }) {
  return (
    <section className="rounded-xl border border-primary/25 bg-primary/5 p-4 sm:p-5">
      <h2 className="font-semibold">BlendIQ {PLANS[given.plan].name}</h2>
      <p className="mt-1 text-sm text-muted-foreground">
        {describeGiven(given)}{" "}
        {given.endsAt
          ? given.plan === "teams"
            ? "After that your salon’s pages close, unless it has turned on Teams under its own Billing."
            : "After that you’re on Free, unless you choose a plan. One you buy starts and is charged right away, and replaces this one."
          : "There’s nothing for you to pay or renew."}
      </p>
    </section>
  );
}

export default async function BillingPage() {
  await requireUser("/account/billing");
  const billing = await getBillingOverview("blendiq").catch((error) => {
    console.error("Unable to load BlendIQ billing.", error);
    return undefined;
  });
  if (billing === undefined) return <p role="alert">Billing is temporarily unavailable. Refresh to try again.</p>;
  if (billing) {
    return (
      <>
        {billing.paidBy ? <SalonPays paidBy={billing.paidBy} /> : billing.given && <Given given={billing.given} />}
        <BillingManager billing={billing} />
      </>
    );
  }
  // Without a Stripe customer of their own, there's nothing to manage.
  const { paidBy, given } = (await getBillingAccount()) ?? {};
  return (
    <div className="space-y-4">
      {paidBy ? <SalonPays paidBy={paidBy} />
        : given ? <Given given={given} />
        : <p className="text-muted-foreground">You’re on BlendIQ Free.</p>}
      {!salonCovers(paidBy) && !givenCovers(given) && <Button asChild><Link href="/blend-iq/compare-plans">Compare plans</Link></Button>}
    </div>
  );
}
