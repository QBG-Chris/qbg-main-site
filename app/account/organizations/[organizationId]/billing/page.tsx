import type { Metadata } from "next";
import { BillingManager } from "@/components/billing/billing-manager";
import { DashboardBackLink } from "@/components/business-dashboard/dashboard-ui";
import { getOrganizationPeople, organizationPath, requireOrganizationManager } from "@/lib/organizations";
import { isBilled, salonPlanState } from "@/lib/salon-plans";
import { getBillingOverview } from "@/lib/self-service-billing";
import { PayForTeam } from "./pay-for-team";

export const metadata: Metadata = { title: "BlendIQ for your team" };

export default async function TeamBillingPage({ params }: { params: Promise<{ organizationId: string }> }) {
  const { organizationId } = await params;
  await requireOrganizationManager(organizationId);
  const loaded = await Promise.all([
    salonPlanState(organizationId),
    getOrganizationPeople(organizationId),
    getBillingOverview(`team-${organizationId}`),
  ]).catch((error) => {
    console.error("Unable to load a team’s billing.", error);
    return null;
  });
  const [state, people, billing] = loaded ?? [];
  return (
    <div className="mt-7 max-w-3xl space-y-6">
      <DashboardBackLink href={organizationPath(organizationId)}>Members and roles</DashboardBackLink>
      {!state || !people ? (
        <p role="alert">Billing is temporarily unavailable. Refresh to try again.</p>
      ) : (
        <>
          {!isBilled(state.plan) && (
            <PayForTeam organizationId={organizationId} names={people.members.map(({ name }) => name)} people={state.people} />
          )}
          {/* Once they've paid before, their invoices stay here. */}
          {billing?.subscription && <BillingManager billing={billing} />}
        </>
      )}
    </div>
  );
}
