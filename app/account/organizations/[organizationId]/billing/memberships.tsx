import { ActionForm } from "@/components/business-dashboard/action-form";
import { DashboardSection } from "@/components/business-dashboard/dashboard-ui";
import { OpenPlaces } from "@/components/team-workspace/open-places";
import { Panel } from "@/components/team-workspace/workspace-ui";
import { canChangePerson } from "@/lib/organization-roles";
import type { OrganizationMember, TeamPlan } from "@/lib/organizations";
import { extraSeats, FREE_ACCOUNTS, formatCents, INCLUDED_SEATS, priceOf, seatPriceOf, teamCents } from "@/lib/plan";
import { hasSeat, isFree, membershipLabel, placeLabel, termsOf } from "@/lib/team-terms";
import { changeSeat } from "../../actions";

/** Who uses a seat and who has a free account, with the control to change who pays, and what that comes to. */
export function Memberships({ members, viewer, organizationId, plan }: {
  members: OrganizationMember[];
  viewer: { userId: string; role: string };
  organizationId: string;
  plan: TeamPlan | null;
}) {
  const { every = "month", invited_cents: invited = 0, is_given: isGiven = false, free_accounts: free } = plan ?? {};
  const seated = members.filter(hasSeat);
  const seats = plan?.seats ?? seated.length;
  const extra = extraSeats(seats);
  // For one more bookable person, who may still be included.
  const mine = teamCents(seats + 1, every) - teamCents(seats, every);
  /** The owner comes first in the list, so the first seats are the ones that Teams includes. */
  function costs(member: OrganizationMember) {
    if (isFree(member)) return "Free";
    if (!hasSeat(member)) return "–";
    return isGiven || seated.indexOf(member) < INCLUDED_SEATS ? "Included" : `${seatPriceOf(every)} a ${every}`;
  }
  return (
    <DashboardSection
      id="memberships" title="Seats"
      description={`Teams includes ${INCLUDED_SEATS} bookable people, with the owner. Each one after that is ${seatPriceOf(every)} a ${every}. Up to ${FREE_ACCOUNTS} people who don’t take clients are free.`}
    >
      <ul className="divide-y divide-border">
        {members.map((member) => {
          const terms = termsOf(member);
          const isViewer = member.user_id === viewer.userId;
          const canChange = !isViewer && terms?.employment_type === "booth_renter" && terms.takes_clients && canChangePerson(viewer.role, member.role);
          return (
            <li key={member.member_id} className="space-y-1 py-4 first:pt-0">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0 space-y-0.5 wrap-anywhere">
                  <h3 className="font-semibold">{member.name}{isViewer && <span className="font-normal text-muted-foreground"> (you)</span>}</h3>
                  <p className="text-sm text-muted-foreground">
                    {[placeLabel(member), membershipLabel(member, isViewer), !isFree(member) && member.has_membership === false && "Not started"].filter(Boolean).join(" · ")}
                  </p>
                </div>
                <p className="text-sm font-semibold tabular-nums">{costs(member)}</p>
              </div>
              {canChange && (
                <Panel group="memberships" label={<>Change who pays<span className="sr-only"> for {member.name}</span></>}>
                  <ActionForm
                    key={terms.billing} action={changeSeat.bind(null, organizationId, member.member_id)} variant="outline"
                    submitLabel={terms.billing === "organization" ? `Ask ${member.name} to pay` : "Give them a seat"}
                  >
                    <input type="hidden" name="billing" value={terms.billing === "organization" ? "individual" : "organization"} />
                    <p className="text-sm text-muted-foreground">
                      {terms.billing === "organization"
                        ? `They’d pay ${priceOf({ plan: "pro", every: "month" })} a month for a Pro of their own, and have to accept that first. Until then, they keep their seat.`
                        : `${isGiven ? "This doesn’t cost the salon anything." : mine ? `This adds ${formatCents(mine)} a ${every} to the salon’s bill.` : "They’d be included in Teams, so the salon’s bill stays the same."} If they pay for a plan themselves, it ends right away, and we refund the time they haven’t used.`}
                    </p>
                  </ActionForm>
                </Panel>
              )}
            </li>
          );
        })}
        <OpenPlaces plan={plan} organizationId={organizationId} />
      </ul>
      <dl className="space-y-1.5 border-t border-border pt-4 text-sm tabular-nums">
        <div className="flex justify-between gap-4">
          <dt>Free accounts{free !== undefined && `, ${Math.max(FREE_ACCOUNTS - free, 0)} of ${FREE_ACCOUNTS} available`}</dt>
          <dd>{formatCents(0)}</dd>
        </div>
        {isGiven ? (
          <div className="flex justify-between gap-4 font-semibold"><dt>Teams, at no cost</dt><dd>{formatCents(0)}</dd></div>
        ) : (
          <>
            <div className="flex justify-between gap-4"><dt>Teams</dt><dd>{priceOf({ plan: "teams", every })}</dd></div>
            {extra > 0 && (
              <div className="flex justify-between gap-4">
                <dt>{extra} extra {extra === 1 ? "seat" : "seats"} at {seatPriceOf(every)}</dt>
                <dd>{formatCents(teamCents(seats, every) - teamCents(0, every))}</dd>
              </div>
            )}
            <div className="flex justify-between gap-4 font-semibold">
              <dt>{plan?.salon_pays ? "The salon pays" : "The salon pays, once Teams is on"}</dt>
              <dd>{formatCents(teamCents(seats, every))} a {every}</dd>
            </div>
          </>
        )}
      </dl>
      {invited > 0 && !isGiven && (
        <p className="mt-3 text-sm text-muted-foreground">Open invitations would add {formatCents(invited)} a {every}.</p>
      )}
      <p className="mt-3 text-sm text-muted-foreground">Bookable people on commission always use a seat. A booth renter can pay for a Pro of their own instead.</p>
    </DashboardSection>
  );
}
