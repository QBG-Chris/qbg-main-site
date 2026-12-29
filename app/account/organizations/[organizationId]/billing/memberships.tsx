import { ActionForm } from "@/components/business-dashboard/action-form";
import { DashboardSection } from "@/components/business-dashboard/dashboard-ui";
import { Field, selectClass } from "@/components/business-dashboard/record-fields";
import { Panel } from "@/components/team-workspace/workspace-ui";
import { canChangePerson } from "@/lib/organization-roles";
import type { OrganizationMember } from "@/lib/organizations";
import { formatCents, monthlyPrice, PAID_PLANS, PLANS } from "@/lib/plan";
import { memberCents, membershipLabel, placeLabel, termsOf } from "@/lib/team-terms";
import { changeOwnerBilling, changeSeat } from "../../actions";

/** Everyone's plan and who pays for it, with the controls to change both. */
export function Memberships({ members, viewer, organizationId, paying }: {
  members: OrganizationMember[];
  viewer: { userId: string; role: string };
  organizationId: string;
  /** Whether the salon's billing is on. */
  paying: boolean;
}) {
  return (
    <DashboardSection id="memberships" title="Memberships" description="Each person’s plan, and who pays for it.">
      <ul className="divide-y divide-border">
        {members.map((member) => {
          const terms = termsOf(member);
          const cents = memberCents(member, paying);
          const isViewer = member.user_id === viewer.userId;
          return (
            <li key={member.member_id} className="space-y-1 py-4 first:pt-0 last:pb-0">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0 space-y-0.5 wrap-anywhere">
                  <h3 className="font-semibold">{member.name}{isViewer && <span className="font-normal text-muted-foreground"> (you)</span>}</h3>
                  <p className="text-sm text-muted-foreground">
                    {[
                      placeLabel(member),
                      membershipLabel(member, isViewer) ?? (cents > 0 ? "Pro, paid by the salon" : "Has a plan of their own"),
                      member.has_membership === false && "Not started",
                    ].filter(Boolean).join(" · ")}
                  </p>
                </div>
                <p className="text-sm font-semibold tabular-nums">{cents > 0 ? `${formatCents(cents)} a month` : "–"}</p>
              </div>
              {member.role === "owner" && isViewer && member.billing && (
                <Panel group="memberships" label="Change who pays for your Pro">
                  <ActionForm key={member.billing} action={changeOwnerBilling.bind(null, organizationId)} submitLabel={member.billing === "organization" ? "Pay for my own Pro" : "Have the salon pay for my Pro"} variant="outline">
                    <input type="hidden" name="billing" value={member.billing === "organization" ? "individual" : "organization"} />
                    <p className="text-sm text-muted-foreground">
                      {member.billing === "organization"
                        ? "You need a Pro plan of your own first. The salon keeps its team pages only while its owner has Pro."
                        : `This adds ${monthlyPrice("pro")} a month to the salon’s bill. Your own plan stops renewing once the salon pays.`}
                    </p>
                  </ActionForm>
                </Panel>
              )}
              {!isViewer && terms && canChangePerson(viewer.role, member.role) && (
                <Panel group="memberships" label={<>Change plan<span className="sr-only"> for {member.name}</span></>}>
                  <ActionForm action={changeSeat.bind(null, organizationId, member.member_id)} submitLabel="Save">
                    <div className="grid gap-4 sm:grid-cols-2">
                      <Field label="Membership">
                        <select name="membership" defaultValue={terms.membership} className={selectClass} required>
                          {PAID_PLANS.map((plan) => <option key={plan} value={plan}>{PLANS[plan].name}, {monthlyPrice(plan)} a month</option>)}
                        </select>
                      </Field>
                      <Field label="Paid by">
                        <select name="billing" defaultValue={terms.billing} className={selectClass} disabled={terms.employment_type === "commission"} required>
                          <option value="organization">The organization</option>
                          <option value="individual">{member.name}</option>
                        </select>
                      </Field>
                    </div>
                    <p className="text-sm text-muted-foreground">
                      {terms.employment_type === "commission"
                        ? "The organization always pays for people on commission."
                        : "If they’d pay for more than now, they have to accept it first."}
                    </p>
                  </ActionForm>
                </Panel>
              )}
            </li>
          );
        })}
      </ul>
    </DashboardSection>
  );
}
