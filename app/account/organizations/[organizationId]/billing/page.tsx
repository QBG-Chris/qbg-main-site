import type { Metadata } from "next";
import { BillingManager } from "@/components/billing/billing-manager";
import { ActionForm } from "@/components/business-dashboard/action-form";
import { getOrganizationPeople, getTeamPlan, isPaying, requireOrganizationManager } from "@/lib/organizations";
import { isBilled, salonPlanState } from "@/lib/salon-plans";
import { getBillingOverview } from "@/lib/self-service-billing";
import { describeUnpaid } from "@/lib/plan";
import { hasSeat } from "@/lib/team-terms";
import { retryUnpaid } from "../../actions";
import { Memberships } from "./memberships";
import { PayForTeam } from "./pay-for-team";

export const metadata: Metadata = { title: "Billing" };

export default async function TeamBillingPage({ params, searchParams }: {
  params: Promise<{ organizationId: string }>; searchParams: Promise<{ new?: string }>;
}) {
  const [{ organizationId }, { new: isNew }] = await Promise.all([params, searchParams]);
  const { user, membership } = await requireOrganizationManager(organizationId);
  // Who the salon pays for can still be changed while Stripe can't be reached.
  const billing = getBillingOverview(`team-${organizationId}`).catch((error) => {
    console.error("Unable to load a team’s card and invoices.", error);
    return undefined;
  });
  const loaded = await Promise.all([
    salonPlanState(organizationId),
    getOrganizationPeople(organizationId),
    getTeamPlan(organizationId),
  ]).catch((error) => {
    console.error("Unable to load a team’s billing.", error);
    return null;
  });
  const [state, people, plan] = loaded ?? [];
  const payments = await billing;
  if (!state || !people) return <p role="alert" className="mt-7">Billing is temporarily unavailable. Refresh to try again.</p>;
  return (
    <div className="mt-7 max-w-3xl space-y-6">
      {!isBilled(state.plan) && (
        <PayForTeam
          organizationId={organizationId} people={state.people} isNew={isNew !== undefined}
          // Turning it on pays for people from before there were terms as well.
          names={people.members.filter((member) => hasSeat(member, true)).map(({ name }) => name)}
        />
      )}
      {/* While an invoice for them is open, paying that is what's asked for below. */}
      {!!plan?.unpaid_people && !payments?.plan?.awaitsPayment && (
        <section role="alert" className="space-y-3 rounded-xl border border-destructive/35 bg-destructive/10 p-4 text-sm">
          <p>{describeUnpaid(plan.unpaid_people, plan.unpaid_until)} Update the payment method below, or try it again.</p>
          <ActionForm action={retryUnpaid.bind(null, organizationId)} submitLabel="Try the payment again" savedLabel="Paid" variant="outline" />
        </section>
      )}
      <Memberships
        members={people.members} organizationId={organizationId} plan={plan ?? null} paying={isPaying(plan ?? null)}
        viewer={{ userId: user.id, role: membership.role }}
      />
      {/* Once they've paid before, their invoices stay here. */}
      {payments?.subscription && <BillingManager billing={payments} />}
      {payments === undefined && isBilled(state.plan) && (
        <p role="alert">The salon’s card and invoices are temporarily unavailable. Refresh to try again.</p>
      )}
    </div>
  );
}
