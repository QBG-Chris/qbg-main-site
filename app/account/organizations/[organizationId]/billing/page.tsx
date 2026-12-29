import type { Metadata } from "next";
import { BillingManager } from "@/components/billing/billing-manager";
import { getOrganizationPeople, getTeamPlan, isPaying, requireOrganizationManager } from "@/lib/organizations";
import { formatCents } from "@/lib/plan";
import { isBilled, salonPlanState, seatsOf } from "@/lib/salon-plans";
import { getBillingOverview } from "@/lib/self-service-billing";
import { memberCents } from "@/lib/team-terms";
import { Memberships } from "./memberships";
import { PayForTeam } from "./pay-for-team";

export const metadata: Metadata = { title: "Billing" };

export default async function TeamBillingPage({ params }: { params: Promise<{ organizationId: string }> }) {
  const { organizationId } = await params;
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
  // Turning it on pays for people from before there were terms as well, each with Pro.
  const covered = people.members.filter((member) => memberCents(member, true) > 0);
  const namesOf = (tier: "plus" | "pro") => covered.filter(({ membership: has }) => (has ?? "pro") === tier).map(({ name }) => name);
  return (
    <div className="mt-7 max-w-3xl space-y-6">
      {!isBilled(state.plan) && (
        <PayForTeam organizationId={organizationId} seats={seatsOf(state)} names={{ plus: namesOf("plus"), pro: namesOf("pro") }} />
      )}
      <Memberships
        members={people.members} organizationId={organizationId} paying={isPaying(plan ?? null)}
        viewer={{ userId: user.id, role: membership.role }}
      />
      {!!plan?.invited_cents && (
        <p className="text-sm text-muted-foreground">Open invitations would add {formatCents(plan.invited_cents)} a month.</p>
      )}
      {/* Once they've paid before, their invoices stay here. */}
      {payments?.subscription && <BillingManager billing={payments} />}
      {payments === undefined && isBilled(state.plan) && (
        <p role="alert">The salon’s card and invoices are temporarily unavailable. Refresh to try again.</p>
      )}
    </div>
  );
}
