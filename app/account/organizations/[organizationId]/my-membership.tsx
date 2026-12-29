import Link from "next/link";
import { ActionForm } from "@/components/business-dashboard/action-form";
import { DashboardSection } from "@/components/business-dashboard/dashboard-ui";
import { Editor } from "@/components/business-dashboard/record-fields";
import { Badge } from "@/components/ui/badge";
import type { MyPlace, OrganizationMember, TeamPlan } from "@/lib/organizations";
import { checkoutPath, PLANS } from "@/lib/plan";
import { agreement, membershipLabel, placeLabel, termsOf } from "@/lib/team-terms";
import { leaveTeam } from "../actions";

/** The team as someone who doesn't run it sees it: their own place, who else is there, and the way out. */
export function MyMembership({ place, members, plan, userId }: {
  place: MyPlace; members: OrganizationMember[]; plan: TeamPlan | null; userId: string;
}) {
  const terms = termsOf(place);
  const mine = members.find(({ user_id }) => user_id === userId);
  const paysOwn = terms?.billing === "individual";
  return (
    <div className="mt-7 grid items-start gap-6 @4xl:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
      <div className="space-y-6">
        <DashboardSection id="place" title="Your place" description={placeLabel(place)}>
          <div className="space-y-4 text-sm">
            {terms && (
              <>
                <p>
                  <strong>{membershipLabel(terms, true)}.</strong>
                  {mine?.has_membership === false && (paysOwn
                    ? " You don’t have it yet."
                    : " It starts once the salon’s billing is on.")}
                </p>
                {paysOwn && mine?.has_membership === false && (
                  <Link href={checkoutPath({ plan: terms.membership, every: "month" })} className="inline-block font-medium text-primary hover:underline">
                    Start BlendIQ {PLANS[terms.membership].name}
                  </Link>
                )}
                <ul className="list-disc space-y-2 pl-5">{agreement(terms).map((point) => <li key={point}>{point}</li>)}</ul>
              </>
            )}
            {!terms && <p>You joined with a role only. The salon can offer you an employment type and a membership, and you’d see what they mean before you accept.</p>}
          </div>
        </DashboardSection>
        <DashboardSection id="leave" title="Leave the team">
          <Editor label="Leave">
            <ActionForm action={leaveTeam.bind(null, place.organization_id)} submitLabel="Leave the team" variant="destructive">
              <p className="text-sm text-muted-foreground">
                You lose access to the salon right away.{" "}
                {place.keeps_clients
                  ? "You keep your own book. The salon keeps the clients you saw here, with those visits, and your sales totals up to today."
                  : "You keep all of your own clients and appointments."}
                {plan?.covers_me && " The plan it pays for ends right away."}
                {paysOwn && " The plan you pay for yourself stays yours."}
              </p>
            </ActionForm>
          </Editor>
        </DashboardSection>
      </div>
      <DashboardSection id="members" title="Who’s here">
        <ul className="divide-y divide-border text-sm">
          {members.map((member) => (
            <li key={member.member_id} className="flex items-center justify-between gap-3 py-3 first:pt-0 last:pb-0">
              <span className="min-w-0 font-medium wrap-anywhere">{member.name}{member.user_id === userId && " (you)"}</span>
              <Badge variant={member.role === "owner" ? "default" : "secondary"}>{placeLabel(member)}</Badge>
            </li>
          ))}
        </ul>
      </DashboardSection>
    </div>
  );
}
