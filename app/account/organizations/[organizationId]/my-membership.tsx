import Link from "next/link";
import { ActionForm } from "@/components/business-dashboard/action-form";
import { DashboardSection } from "@/components/business-dashboard/dashboard-ui";
import { Editor } from "@/components/business-dashboard/record-fields";
import { Badge } from "@/components/ui/badge";
import type { MyPlace, OrganizationMember, TeamPlan } from "@/lib/organizations";
import { checkoutPath } from "@/lib/plan";
import { agreement, isFree, membershipLabel, placeLabel, termsOf } from "@/lib/team-terms";
import { leaveTeam } from "../actions";

/** The team as someone who doesn't run it sees it: their own place, who else is there, and the way out. */
export function MyMembership({ place, members, plan, userId }: {
  place: MyPlace; members: OrganizationMember[]; plan: TeamPlan | null; userId: string;
}) {
  const terms = termsOf(place);
  const mine = members.find(({ user_id }) => user_id === userId);
  const paysOwn = terms?.billing === "individual";
  const waits = mine?.has_membership === false && !isFree(place);
  return (
    <div className="mt-7 max-w-3xl space-y-6">
      <DashboardSection id="place" title="Your place" description={placeLabel(place)}>
        <div className="space-y-4 text-sm">
          {terms && (
            <>
              <p>
                <strong>{membershipLabel(terms, true)}.</strong>
                {waits && (paysOwn
                  ? " You don’t have it yet. The team’s other pages open once you do."
                  : " It starts, and the team’s other pages open, once the salon has Teams.")}
              </p>
              {paysOwn && waits && (
                <Link href={checkoutPath({ plan: "pro", every: "month" })} className="inline-block font-medium text-primary hover:underline">
                  Start BlendIQ Pro
                </Link>
              )}
              <ul className="list-disc space-y-2 pl-5">{agreement(terms).map((point) => <li key={point}>{point}</li>)}</ul>
            </>
          )}
          {!terms && <p>You joined with a role only. The salon can offer you an employment type and say who pays for your BlendIQ, and you’d see what they mean before you accept.</p>}
        </div>
      </DashboardSection>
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
      <Editor label="Leave the team">
        <ActionForm action={leaveTeam.bind(null, place.organization_id)} submitLabel="Leave the team" redirected="You’ve left the team." variant="destructive">
          <p className="text-sm text-muted-foreground">
            You lose access to the salon right away.{" "}
            {place.keeps_clients
              ? "You keep your own book. The salon keeps the clients you saw here, with those visits, and your sales totals up to today."
              : "You keep all of your own clients and appointments."}
            {plan?.covers_me && " Your seat, and the Pro that comes with it, ends right away."}
            {paysOwn && " The plan you pay for yourself stays yours."}
          </p>
        </ActionForm>
      </Editor>
    </div>
  );
}
