import Link from "next/link";
import { ActionForm } from "@/components/business-dashboard/action-form";
import { DashboardSection } from "@/components/business-dashboard/dashboard-ui";
import { Editor } from "@/components/business-dashboard/record-fields";
import { Badge } from "@/components/ui/badge";
import { LoadingStatus, Skeleton } from "@/components/ui/skeleton";
import { InviteFields } from "@/components/team-workspace/invite-fields";
import { NeedsPro } from "@/components/team-workspace/needs-pro";
import { TermsFields } from "@/components/team-workspace/terms-fields";
import { Panel, Panels } from "@/components/team-workspace/workspace-ui";
import { assignableRoles, canChangePerson, describeRole, ORGANIZATION_ROLES, roleLabel } from "@/lib/organization-roles";
import {
  isPaying, offerTo, organizationPath, type MyPlace, type OrganizationInvitation, type OrganizationMember, type OrganizationPeople, type TeamPlan,
} from "@/lib/organizations";
import { countPeople, describeUnpaid, formatCents, teamCents } from "@/lib/plan";
import { ROSTER_PATH } from "@/lib/salon/access";
import {
  hasSeat, leavingNote, membershipLabel, placeLabel, STANDARD_TERMS, TERM_ROLES, termsOf, type TeamTerms,
} from "@/lib/team-terms";
import { cn } from "@/lib/utils";
import { changeTerms, handOver, invitePeople, removeMember, withdrawHandover, withdrawInvitation } from "../actions";

/** What every row needs to know about the page it's on. */
type Organization = {
  organizationId: string;
  viewer: { userId: string; role: string };
  /** Whether this is the Quantum Beauty Group organization, whose roles also open parts of this site. */
  qbg: boolean;
  /** Who pays for BlendIQ, or null when that couldn't be loaded. */
  plan: TeamPlan | null;
  /** For the owner: who they've offered the salon to. */
  handover?: OrganizationPeople["handover"];
};

const page = "mt-7 max-w-3xl space-y-6";
const rowClass = "space-y-3 py-5 first:pt-0 last:pb-0";
const rowHeader = "flex flex-wrap items-start justify-between gap-3";
const lastDay = new Intl.DateTimeFormat("en-US", { dateStyle: "medium", timeZone: "America/Chicago" });

const hasExpired = ({ expires_at }: OrganizationInvitation) => new Date(expires_at) <= new Date();
const initials = (name: string) => name.split(/\s+/).slice(0, 2).map(([first]) => first).join("");

/** The roles that someone may give out. A stylist who rents a booth is one by employment, not by role. */
const termRoles = (mine: string) => TERM_ROLES.filter((role) => assignableRoles(mine).includes(role));
const costOf = (plan: TeamPlan | null) => ({ people: plan?.seats, every: plan?.every ?? "month", isPaying: isPaying(plan) } as const);

/** Someone from before there were terms starts from what they are now. */
const startingTerms = ({ role, ...stored }: OrganizationMember): TeamTerms => termsOf({ role, ...stored }) ?? {
  ...STANDARD_TERMS,
  role: TERM_ROLES.find((choice) => choice === role) ?? "stylist",
  employment_type: role === "booth_renter" ? "booth_renter" : "commission",
};

function MemberRow({ member, offer, organizationId, viewer, qbg, plan, handover }: Organization & {
  member: OrganizationMember;
  /** A role they were offered and haven't accepted yet. */
  offer?: OrganizationInvitation;
}) {
  const { member_id: id, name, email, role } = member;
  const isViewer = member.user_id === viewer.userId;
  const membership = membershipLabel(member, isViewer);
  const seat = hasSeat(member, isPaying(plan));
  return (
    <li className={rowClass}>
      <div className={rowHeader}>
        <div className="flex min-w-0 items-start gap-3">
          <span aria-hidden className="grid size-10 shrink-0 place-items-center rounded-full bg-secondary text-sm font-bold uppercase text-secondary-foreground">
            {initials(name)}
          </span>
          <div className="min-w-0 space-y-1 wrap-anywhere">
            <h3 className="font-semibold">{name}{isViewer && <span className="font-normal text-muted-foreground"> (you)</span>}</h3>
            {email && <p className="text-sm text-muted-foreground">{email}</p>}
            {membership && <p className="text-sm text-muted-foreground">{membership}{member.has_membership === false && " (not started)"}</p>}
          </div>
        </div>
        <Badge variant={role === "owner" ? "default" : "secondary"}>{placeLabel(member)}</Badge>
      </div>

      {offer && (
        <div className="space-y-3 rounded-lg bg-muted/60 p-3 text-sm">
          <p>
            {hasExpired(offer)
              ? `They didn’t accept in time: ${placeLabel(offer)}. Choose it again to renew the offer.`
              : `Waiting for them to accept: ${[placeLabel(offer), membershipLabel(offer)].filter(Boolean).join(", ")}. Until then, nothing changes for them.`}
          </p>
          {assignableRoles(viewer.role).includes(offer.role) && (
            <ActionForm action={withdrawInvitation.bind(null, organizationId, offer.invitation_id)} submitLabel="Withdraw offer" variant="outline" />
          )}
        </div>
      )}

      {handover?.user_id === member.user_id && (
        <div className="space-y-3 rounded-lg bg-muted/60 p-3 text-sm">
          <p>
            You’ve offered them the salon. It’s theirs once they accept, which they can do until {lastDay.format(new Date(handover.expires_at))}.
            Until then, nothing changes.
          </p>
          <ActionForm action={withdrawHandover.bind(null, organizationId)} submitLabel="Keep the salon" variant="outline" />
        </div>
      )}

      {!isViewer && canChangePerson(viewer.role, role) && (
        <Panels>
          <Panel group={id} label={<>Role and plan<span className="sr-only"> for {name}</span></>}>
            <ActionForm action={changeTerms.bind(null, organizationId, id)} submitLabel="Save">
              <TermsFields
                roles={termRoles(viewer.role)} initial={startingTerms(member)} cost={costOf(plan)}
                current={{
                  sharesBook: member.shares_book ?? false, keepsClients: member.keeps_clients ?? false,
                  billing: member.billing ?? null, hasSeat: seat,
                }}
              />
            </ActionForm>
          </Panel>
          {viewer.role === "owner" && role === "admin" && handover?.user_id !== member.user_id && (
            <Panel group={id} label={<>Hand over<span className="sr-only"> to {name}</span></>}>
              <p className="text-sm text-muted-foreground">
                Once {name} accepts, they’re the owner and you’re a manager. Only they can hand it back.
                {(plan?.salon_pays || plan?.needs_payment) && " They add a card of their own for the salon first, and yours comes off."}
                {handover && " This replaces the offer you’ve made to someone else."}
                {member.has_membership === false && " They need to have Pro first."}
                {qbg && " You’ll lose access to locations, contracts and booth rent on this site."}
              </p>
              <ActionForm action={handOver.bind(null, organizationId, id)} submitLabel="Offer them the salon" savedLabel="Offered" variant="destructive" />
            </Panel>
          )}
          <Panel group={id} label={<>Remove<span className="sr-only"> {name}</span></>}>
            <p className="text-sm text-muted-foreground">
              {name} loses access to this organization right away. {leavingNote(member)}
              {qbg && " Their salon portal login and booth rent there don’t change."}
              {seat && ` The Pro the salon pays for ends${plan?.seats ? `: ${formatCents(teamCents(plan.seats - 1, plan.every ?? "month"))} a ${plan.every ?? "month"} instead of ${formatCents(teamCents(plan.seats, plan.every ?? "month"))}` : ""}.`}
              {member.billing === "individual" && " They keep the plan they pay for themselves."}
            </p>
            <ActionForm action={removeMember.bind(null, organizationId, id)} submitLabel="Remove member" variant="destructive" />
          </Panel>
        </Panels>
      )}
    </li>
  );
}

function InvitationRow({ invitation, organizationId, viewer }: Organization & { invitation: OrganizationInvitation }) {
  const { invitation_id: id, email, role, expires_at } = invitation;
  const terms = termsOf(invitation);
  const expired = hasExpired(invitation);
  return (
    <li className={rowClass}>
      <div className={rowHeader}>
        <div className="min-w-0 space-y-1 wrap-anywhere">
          <h3 className="font-semibold">{email}</h3>
          {terms && <p className="text-sm text-muted-foreground">{membershipLabel(terms)}</p>}
          <p className="text-sm text-muted-foreground">{expired ? "Expired" : `Open until ${lastDay.format(new Date(expires_at))}`}</p>
        </div>
        <Badge variant="outline">{placeLabel(invitation)}</Badge>
      </div>
      {/* Only an owner may change an invitation to be a manager. */}
      {assignableRoles(viewer.role).includes(role) && (
        <div className="flex flex-wrap items-start gap-3">
          <ActionForm action={invitePeople.bind(null, organizationId)} submitLabel="Send again" variant={expired ? "default" : "outline"}>
            <input type="hidden" name="emails" value={email} />
            {/* The same offer again. One from before there were terms only has a role. */}
            {Object.entries(terms ?? { role, only_role: "yes" }).map(([field, value]) => (
              <input key={field} type="hidden" name={field} value={value} />
            ))}
          </ActionForm>
          <ActionForm action={withdrawInvitation.bind(null, organizationId, id)} submitLabel="Withdraw" variant="outline" />
        </div>
      )}
    </li>
  );
}

/** For looking up, so it stays folded away. */
function Roles({ members, qbg }: { members: OrganizationMember[]; qbg: boolean }) {
  return (
    <Editor label="What each role can do">
      <dl className="divide-y divide-border text-sm">
        {ORGANIZATION_ROLES.map((role) => {
          const count = members.filter((member) => member.role === role).length;
          if (role === "member" && !count) return null;
          return (
            <div key={role} className="space-y-1 py-3.5 first:pt-0 last:pb-0">
              <dt className="flex items-baseline justify-between gap-3 font-semibold">
                {roleLabel(role)}
                <span className="shrink-0 font-normal text-muted-foreground tabular-nums">
                  {count === 1 ? "1 person" : count ? `${count} people` : "Nobody yet"}
                </span>
              </dt>
              <dd className="text-muted-foreground">{describeRole(role, qbg)}</dd>
            </div>
          );
        })}
      </dl>
    </Editor>
  );
}

const planDay = new Intl.DateTimeFormat("en-US", { dateStyle: "long", timeZone: "America/Chicago" });

/** What the salon pays for its people in a line or two. Billing has the rest. */
function PlanNote({ plan, organizationId }: { plan: TeamPlan; organizationId: string }) {
  const {
    salon_pays: pays, ends_at: endsAt, needs_payment: owes, seats = 0, every = "month", discount_percent: percent, cents = 0, invited_cents: invited,
    grace_ends_at: graceEndsAt, unpaid_people: unpaid = 0, unpaid_until: unpaidUntil,
  } = plan;
  const warns = owes || unpaid > 0;
  return (
    <div id="plans" className={cn(
      "flex flex-wrap items-center justify-between gap-x-6 gap-y-2 rounded-xl border p-4 text-sm",
      warns ? "border-destructive/35 bg-destructive/10" : "border-border bg-card",
    )}>
      <p role={warns ? "alert" : undefined} className="min-w-0">
        {owes && graceEndsAt ? `The salon’s last payment didn’t go through. Everyone keeps Pro until ${planDay.format(new Date(graceEndsAt))}.`
          : owes ? "The salon’s last payment didn’t go through, so the Pro it pays for is off right now."
          : unpaid > 0 ? describeUnpaid(unpaid, unpaidUntil)
          : seats === 0 ? "The salon isn’t paying for anyone’s Pro."
          : `${pays ? "The salon pays" : "Once its billing is on, the salon pays"} for ${countPeople(seats)}: ${formatCents(cents)} a ${every}, with ${percent}% off.`}
        {!warns && pays && endsAt && ` It stops paying on ${planDay.format(new Date(endsAt))}.`}
        {!!invited && ` Open invitations would add ${formatCents(invited)}.`}
      </p>
      <Link href={`${organizationPath(organizationId)}/billing`} className="font-medium text-primary hover:underline">
        {warns ? "Fix the payment" : pays || seats === 0 ? "Open Billing" : "Turn on billing"}
      </Link>
    </div>
  );
}

/** Who is in the organization, the role each of them has, and the invitations still waiting. */
export function OrganizationMembers({ members, invitations, place, ...organization }: Organization & OrganizationPeople & { place: MyPlace }) {
  const { organizationId, viewer, qbg, plan } = organization;
  const waiting = invitations.filter((invitation) => !members.some((member) => offerTo(member, [invitation])));

  return (
    <div className={page}>
      {place.is_covered === false ? <NeedsPro place={place} what="Inviting people" /> : (
        <Editor label="Invite people">
          <ActionForm action={invitePeople.bind(null, organizationId)} submitLabel="Send invitation" resetOnSuccess>
            <InviteFields roles={termRoles(viewer.role)} cost={costOf(plan)} />
            <p className="text-sm text-muted-foreground">
              We’ll email each of them a link to sign in with that address and accept. They can also accept in the BlendIQ app. An invitation is open for 14 days.
            </p>
          </ActionForm>
        </Editor>
      )}
      {plan && <PlanNote plan={plan} organizationId={organizationId} />}
      {waiting.length > 0 && (
        <DashboardSection id="invitations" title="Invitations" description="People who haven’t joined yet.">
          <ul className="divide-y divide-border">
            {waiting.map((invitation) => (
              <InvitationRow key={invitation.invitation_id} invitation={invitation} {...organization} />
            ))}
          </ul>
        </DashboardSection>
      )}
      <DashboardSection id="members" title="Members">
        {/* A removed person's row takes its own message with it, so the new total is announced instead. */}
        <LoadingStatus>{`Members: ${members.length}. Invitations waiting: ${waiting.length}.`}</LoadingStatus>
        <ul className="divide-y divide-border">
          {members.map((member) => (
            <MemberRow key={member.member_id} member={member} offer={offerTo(member, invitations)} {...organization} />
          ))}
        </ul>
      </DashboardSection>
      <Roles members={members} qbg={qbg} />
      {qbg && (
        <p className="text-sm text-muted-foreground">
          Salon portal logins are a separate list, and changes here don’t affect them. Manage those in{" "}
          <Link href={ROSTER_PATH} className="font-medium text-primary hover:underline">Salon onboarding</Link>.
        </p>
      )}
    </div>
  );
}

/** Holds the page's shape until the members load. */
export function OrganizationMembersSkeleton() {
  return (
    <div className={page}>
      <LoadingStatus>Loading the members…</LoadingStatus>
      <Skeleton className="block h-12.5 w-full rounded-xl" />
      <DashboardSection id="members" title="Members">
        <ul className="divide-y divide-border">
          {[1, 2, 3].map((placeholder) => (
            <li key={placeholder} className={rowClass}>
              <div className={rowHeader}>
                <div className="flex min-w-0 items-start gap-3">
                  <Skeleton className="size-10 shrink-0 rounded-full" />
                  <div className="space-y-1">
                    <p><Skeleton className="w-32" /></p>
                    <p className="text-sm"><Skeleton className="w-48" /></p>
                  </div>
                </div>
                <Skeleton className="h-6.5 w-16 rounded-full" />
              </div>
            </li>
          ))}
        </ul>
      </DashboardSection>
    </div>
  );
}
