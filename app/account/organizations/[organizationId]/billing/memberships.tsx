import { ActionForm } from "@/components/business-dashboard/action-form";
import { DashboardSection } from "@/components/business-dashboard/dashboard-ui";
import { Panel } from "@/components/team-workspace/workspace-ui";
import { canChangePerson } from "@/lib/organization-roles";
import type { OrganizationMember, TeamPlan } from "@/lib/organizations";
import { countPeople, formatCents, PLANS, priceOf, teamCents } from "@/lib/plan";
import { hasSeat, membershipLabel, placeLabel, termsOf } from "@/lib/team-terms";
import { changeOwnerBilling, changeSeat } from "../../actions";

/** Who pays for each person's Pro, with the control to change it, and what that comes to. */
export function Memberships({ members, viewer, organizationId, plan, paying }: {
  members: OrganizationMember[];
  viewer: { userId: string; role: string };
  organizationId: string;
  plan: TeamPlan | null;
  /** Whether the salon's billing is on. */
  paying: boolean;
}) {
  const { seats = 0, every = "month", discount_percent: percent = 0, cents = 0, invited_cents: invited = 0 } = plan ?? {};
  const price = `${priceOf({ plan: "pro", every })} a ${every}`;
  const fullCents = (PLANS.pro[every].cents ?? 0) * seats;
  // For one more person, which also changes the discount.
  const mine = formatCents(teamCents(seats + 1, every) - teamCents(seats, every));
  return (
    <DashboardSection id="memberships" title="Memberships" description="Everyone on the team needs BlendIQ Pro. Choose who pays for it.">
      <ul className="divide-y divide-border">
        {members.map((member) => {
          const terms = termsOf(member);
          const seat = hasSeat(member, paying);
          const isViewer = member.user_id === viewer.userId;
          const canChange = !isViewer && terms?.employment_type === "booth_renter" && canChangePerson(viewer.role, member.role);
          return (
            <li key={member.member_id} className="space-y-1 py-4 first:pt-0">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0 space-y-0.5 wrap-anywhere">
                  <h3 className="font-semibold">{member.name}{isViewer && <span className="font-normal text-muted-foreground"> (you)</span>}</h3>
                  <p className="text-sm text-muted-foreground">
                    {[
                      placeLabel(member),
                      membershipLabel(member, isViewer) ?? (seat ? "Pro, paid by the salon" : "Has a plan of their own"),
                      member.has_membership === false && "Not started",
                    ].filter(Boolean).join(" · ")}
                  </p>
                </div>
                <p className="text-sm font-semibold tabular-nums">{seat ? price : "–"}</p>
              </div>
              {member.role === "owner" && isViewer && member.billing && (
                <Panel group="memberships" label="Change who pays for your Pro">
                  <ActionForm key={member.billing} action={changeOwnerBilling.bind(null, organizationId)} submitLabel={member.billing === "organization" ? "Pay for my own Pro" : "Have the salon pay for my Pro"} variant="outline">
                    <input type="hidden" name="billing" value={member.billing === "organization" ? "individual" : "organization"} />
                    <p className="text-sm text-muted-foreground">
                      {member.billing === "organization"
                        ? "You need a Pro plan of your own first. The team’s pages only open for people who have Pro."
                        : `This adds ${mine} a ${every} to the salon’s bill, and counts toward its team discount. If you pay for a plan yourself, it ends once the salon pays, and we refund the time you haven’t used.`}
                    </p>
                  </ActionForm>
                </Panel>
              )}
              {canChange && (
                <Panel group="memberships" label={<>Change who pays<span className="sr-only"> for {member.name}</span></>}>
                  <ActionForm
                    key={terms.billing} action={changeSeat.bind(null, organizationId, member.member_id)} variant="outline"
                    submitLabel={terms.billing === "organization" ? `Ask ${member.name} to pay` : "Have the salon pay"}
                  >
                    <input type="hidden" name="billing" value={terms.billing === "organization" ? "individual" : "organization"} />
                    <p className="text-sm text-muted-foreground">
                      {terms.billing === "organization"
                        ? "They have to accept it first. Until then, the salon keeps paying."
                        : `This adds ${mine} a ${every} to the salon’s bill. If they pay for a plan themselves, it ends once the salon pays, and we refund the time they haven’t used.`}
                    </p>
                  </ActionForm>
                </Panel>
              )}
            </li>
          );
        })}
      </ul>
      {seats > 0 && (
        <dl className="space-y-1.5 border-t border-border pt-4 text-sm tabular-nums">
          <div className="flex justify-between gap-4">
            <dt>Team discount, {percent}% for {countPeople(seats)}</dt>
            <dd>−{formatCents(fullCents - cents)}</dd>
          </div>
          <div className="flex justify-between gap-4 font-semibold">
            <dt>{paying ? "The salon pays" : "The salon pays, once billing is on"}</dt>
            <dd>{formatCents(cents)} a {every}</dd>
          </div>
        </dl>
      )}
      {invited > 0 && (
        <p className="mt-3 text-sm text-muted-foreground">Open invitations would add {formatCents(invited)} a {every}.</p>
      )}
      <p className="mt-3 text-sm text-muted-foreground">The salon always pays for people on commission.</p>
    </DashboardSection>
  );
}
