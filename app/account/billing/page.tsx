import type { Metadata } from "next";
import Link from "next/link";
import { BillingManager } from "@/components/billing/billing-manager";
import { Button } from "@/components/ui/button";
import { requireUser } from "@/lib/auth";
import { getBillingAccount, type PaidBy } from "@/lib/billing";
import { PLANS, salonCovers } from "@/lib/plan";
import { getBillingOverview } from "@/lib/self-service-billing";

export const metadata: Metadata = { title: "BlendIQ billing" };

const day = new Intl.DateTimeFormat("en-US", { dateStyle: "long", timeZone: "America/Chicago" });

/** Who pays when it isn't them. */
function SalonPays({ paidBy: { name, endsAt, plan = "pro" } }: { paidBy: PaidBy }) {
  return (
    <section className="rounded-xl border border-primary/25 bg-primary/5 p-4 sm:p-5">
      <h2 className="font-semibold wrap-anywhere">{name} pays for your BlendIQ {PLANS[plan].name}</h2>
      <p className="mt-1 text-sm text-muted-foreground">
        {endsAt
          ? `It stops paying on ${day.format(new Date(endsAt))}. Choose a plan of your own to keep what isn’t on Free.`
          : `There’s nothing for you to pay. It lasts while you’re on the team and the salon keeps paying.${plan === "plus" ? " You can still choose Pro and pay for it yourself." : ""}`}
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
        {billing.paidBy && <SalonPays paidBy={billing.paidBy} />}
        <BillingManager billing={billing} />
      </>
    );
  }
  // Without a Stripe customer of their own, there's nothing to manage.
  const paidBy = await getBillingAccount().then((account) => account?.paidBy);
  return (
    <div className="space-y-4">
      {paidBy ? <SalonPays paidBy={paidBy} /> : <p className="text-muted-foreground">You don’t have a BlendIQ subscription yet.</p>}
      {!salonCovers(paidBy, "pro") && <Button asChild><Link href="/blend-iq/compare-plans">Compare plans</Link></Button>}
    </div>
  );
}
