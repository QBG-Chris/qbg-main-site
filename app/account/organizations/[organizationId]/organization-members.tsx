import type { ReactNode } from "react";
import Link from "next/link";
import { ActionForm } from "@/components/business-dashboard/action-form";
import { DashboardSection } from "@/components/business-dashboard/dashboard-ui";
import { Editor } from "@/components/business-dashboard/record-fields";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { LoadingStatus, Skeleton } from "@/components/ui/skeleton";
import { TermsFields } from "@/components/team-workspace/terms-fields";
import { assignableRoles, canChangePerson, describeRole, ORGANIZATION_ROLES, roleLabel } from "@/lib/organization-roles";
import {
  isPaying, offerTo, organizationPath, type OrganizationInvitation, type OrganizationMember, type OrganizationPeople, type TeamPlan,
} from "@/lib/organizations";
import { formatCents, PLANS } from "@/lib/plan";
import { ROSTER_PATH } from "@/lib/salon/access";
import {
  leavingNote, memberCents, membershipLabel, placeLabel, STANDARD_TERMS, TERM_ROLES, termsOf, type TeamTerms,
} from "@/lib/team-terms";
import { changeTerms, handOver, invitePerson, removeMember, withdrawInvitation } from "../actions";

/** What every row needs to know about the page it's on. */
type Organization = {
  organizationId: string;
  viewer: { userId: string; role: string };
  /** Whether this is the Quantum Beauty Group organization, whose roles also open parts of this site. */
  qbg: boolean;
  /** Who pays for BlendIQ, or null when that couldn't be loaded. */
  plan: TeamPlan | null;
};

const grid = "mt-7 grid items-start gap-6 @4xl:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]";
const rowClass = "space-y-3 py-5 first:pt-0 last:pb-0";
const rowHeader = "flex flex-wrap items-start justify-between gap-3";
const lastDay = new Intl.DateTimeFormat("en-US", { dateStyle: "medium", timeZone: "America/Chicago" });

const hasExpired = ({ expires_at }: OrganizationInvitation) => new Date(expires_at) <= new Date();
const initials = (name: string) => name.split(/\s+/).slice(0, 2).map(([first]) => first).join("");

/** The roles that someone may give out. A stylist who rents a booth is one by employment, not by role. */
const termRoles = (mine: string) => TERM_ROLES.filter((role) => assignableRoles(mine).includes(role));
const costOf = (plan: TeamPlan | null) => ({ monthlyCents: plan?.monthly_cents, isPaying: isPaying(plan) });

/** Someone from before there were terms starts from what they are now. */
const startingTerms = ({ role, ...stored }: OrganizationMember): TeamTerms => termsOf({ role, ...stored }) ?? {
  ...STANDARD_TERMS,
  role: TERM_ROLES.find((choice) => choice === role) ?? "stylist",
  employment_type: role === "booth_renter" ? "booth_renter" : "commission",
};

/** One change to make to a person. Panels in the same group open one at a time. */
function Panel({ group, label, children }: { group: string; label: ReactNode; children: ReactNode }) {
  return (
    <details name={group} className="min-w-0 open:w-full">
      <summary className="cursor-pointer py-2.5 text-sm font-medium text-muted-foreground hover:text-foreground">{label}</summary>
      <div className="space-y-4 pb-2 wrap-anywhere">{children}</div>
    </details>
  );
}

function MemberRow({ member, offer, organizationId, viewer, qbg, plan }: Organization & {
  member: OrganizationMember;
  /** A role they were offered and haven't accepted yet. */
  offer?: OrganizationInvitation;
}) {
  const { member_id: id, name, email, role } = member;
  const isViewer = member.user_id === viewer.userId;
  const membership = membershipLabel(member, isViewer);
  const seat = memberCents(member, isPaying(plan));
  // An owner has Pro, so handing the salon to someone it pays Plus for costs more.
  const proCosts = member.billing === "organization" && member.membership === "plus" ? PLANS.pro.month.cents - PLANS.plus.month.cents : 0;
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

      {!isViewer && canChangePerson(viewer.role, role) && (
        <div className="flex flex-wrap items-start gap-x-5">
          <Panel group={id} label={<>Role and plan<span className="sr-only"> for {name}</span></>}>
            <ActionForm action={changeTerms.bind(null, organizationId, id)} submitLabel="Save">
              <TermsFields
                roles={termRoles(viewer.role)} initial={startingTerms(member)} cost={costOf(plan)} seatCents={seat}
                current={{
                  sharesBook: member.shares_book ?? false, keepsClients: member.keeps_clients ?? false,
                  billing: member.billing ?? null, membership: member.membership ?? null,
                }}
              />
            </ActionForm>
          </Panel>
          {viewer.role === "owner" && role === "admin" && (
            <Panel group={id} label={<>Hand over<span className="sr-only"> to {name}</span></>}>
              <p className="text-sm text-muted-foreground">
                {name} becomes the owner and you become a manager. Only they can hand it back.
                {proCosts > 0 && ` The salon will pay for Pro for them instead of Plus${plan?.monthly_cents === undefined ? "" : `: ${formatCents(plan.monthly_cents + proCosts)} a month instead of ${formatCents(plan.monthly_cents)}`}.`}
                {qbg && " You’ll lose access to locations, contracts and booth rent on this site."}
              </p>
              <ActionForm action={handOver.bind(null, organizationId, id)} submitLabel="Hand over ownership" variant="destructive" />
            </Panel>
          )}
          <Panel group={id} label={<>Remove<span className="sr-only"> {name}</span></>}>
            <p className="text-sm text-muted-foreground">
              {name} loses access to this organization right away. {leavingNote(member)}
              {qbg && " Their salon portal login and booth rent there don’t change."}
              {seat > 0 && ` The plan the salon pays for ends${plan?.monthly_cents === undefined ? "" : `: ${formatCents(plan.monthly_cents - seat)} a month instead of ${formatCents(plan.monthly_cents)}`}.`}
              {member.billing === "individual" && " They keep the plan they pay for themselves."}
            </p>
            <ActionForm action={removeMember.bind(null, organizationId, id)} submitLabel="Remove member" variant="destructive" />
          </Panel>
        </div>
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
          <ActionForm action={invitePerson.bind(null, organizationId)} submitLabel="Send again" variant={expired ? "default" : "outline"}>
            <input type="hidden" name="email" value={email} />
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

function RolesCard({ members, qbg = false }: { members?: OrganizationMember[]; qbg?: boolean }) {
  return (
    <DashboardSection id="roles" title="Roles" description="What each role can do, and how many people have it.">
      <dl className="divide-y divide-border">
        {ORGANIZATION_ROLES.map((role) => {
          const count = members?.filter((member) => member.role === role).length;
          if (role === "member" && !count) return null;
          return (
            <div key={role} className="space-y-1 py-4 first:pt-0 last:pb-0">
              <dt className="flex items-baseline justify-between gap-3 font-semibold">
                {roleLabel(role)}
                <span className="shrink-0 font-normal text-muted-foreground tabular-nums">
                  {count === undefined ? <Skeleton className="w-14" /> : count === 1 ? "1 person" : count ? `${count} people` : "Nobody yet"}
                </span>
              </dt>
              <dd className="text-sm text-muted-foreground">{describeRole(role, qbg)}</dd>
            </div>
          );
        })}
      </dl>
    </DashboardSection>
  );
}

/** What the salon pays for its people, and the way to change it. */
function PlanCard({ plan, organizationId }: { plan: TeamPlan; organizationId: string }) {
  const { salon_pays: pays, ends_at: endsAt, needs_payment: owes, monthly_cents: cents, invited_cents: invited } = plan;
  const seats = (plan.plus_seats ?? 0) + (plan.pro_seats ?? 0);
  const people = seats === 1 ? "1 person’s plan" : `${seats} people’s plans`;
  return (
    <DashboardSection id="plans" title="BlendIQ plans">
      <div className="space-y-4 text-sm">
        {owes ? (
          <p role="alert" className="font-medium text-destructive">
            The salon’s last payment didn’t go through, so the plans it pays for are off right now.
          </p>
        ) : seats === 0 ? (
          <p>The salon isn’t paying for anyone’s plan.</p>
        ) : (
          <p>
            {pays ? `The salon pays for ${people}: ` : `Once its billing is on, the salon pays for ${people}: `}
            <span className="tabular-nums">{formatCents(cents ?? 0)}</span> a month.
            {pays && endsAt && ` It stops paying on ${planDay.format(new Date(endsAt))}.`}
          </p>
        )}
        {!!invited && <p className="text-muted-foreground">Open invitations would add {formatCents(invited)} a month.</p>}
        <Link href={`${organizationPath(organizationId)}/billing`} className="inline-block font-medium text-primary hover:underline">
          {owes ? "Fix the payment" : pays ? "Manage billing" : seats > 0 ? "Turn on billing" : "Choose who the salon pays for"}
        </Link>
      </div>
    </DashboardSection>
  );
}

const planDay = new Intl.DateTimeFormat("en-US", { dateStyle: "long", timeZone: "America/Chicago" });

/** Who is in the organization, the role each of them has, and the invitations still waiting. */
export function OrganizationMembers({ members, invitations, ...organization }: Organization & OrganizationPeople) {
  const { organizationId, viewer, qbg, plan } = organization;
  const waiting = invitations.filter((invitation) => !members.some((member) => offerTo(member, [invitation])));

  return (
    <div className={grid}>
      <div className="space-y-6">
        <DashboardSection id="members" title="Members">
          {/* A removed person's row takes its own message with it, so the new total is announced instead. */}
          <LoadingStatus>{`Members: ${members.length}. Invitations waiting: ${waiting.length}.`}</LoadingStatus>
          <div className="space-y-5">
            <Editor label="Invite someone">
              <ActionForm action={invitePerson.bind(null, organizationId)} submitLabel="Send invitation" resetOnSuccess>
                <label className="block space-y-1.5 text-sm font-medium">
                  <span className="block">Email</span>
                  <Input type="email" name="email" maxLength={254} autoComplete="off" required />
                </label>
                <TermsFields roles={termRoles(viewer.role)} initial={STANDARD_TERMS} cost={costOf(plan)} />
                <p className="text-sm text-muted-foreground">
                  We’ll email them a link to sign in with this address and accept. They can also accept in the BlendIQ app. The invitation is open for 14 days.
                </p>
              </ActionForm>
            </Editor>
            <ul className="divide-y divide-border">
              {members.map((member) => (
                <MemberRow key={member.member_id} member={member} offer={offerTo(member, invitations)} {...organization} />
              ))}
            </ul>
            {qbg && (
              <p className="border-t border-border pt-4 text-sm text-muted-foreground">
                Salon portal logins are a separate list, and changes here don’t affect them. Manage those in{" "}
                <Link href={ROSTER_PATH} className="font-medium text-primary hover:underline">Salon onboarding</Link>.
              </p>
            )}
          </div>
        </DashboardSection>
        {waiting.length > 0 && (
          <DashboardSection id="invitations" title="Invitations" description="People who haven’t joined yet.">
            <ul className="divide-y divide-border">
              {waiting.map((invitation) => (
                <InvitationRow key={invitation.invitation_id} invitation={invitation} {...organization} />
              ))}
            </ul>
          </DashboardSection>
        )}
      </div>
      <div className="space-y-6">
        {plan && <PlanCard plan={plan} organizationId={organizationId} />}
        <RolesCard members={members} qbg={qbg} />
      </div>
    </div>
  );
}

/** Holds the page's shape until the members load. */
export function OrganizationMembersSkeleton() {
  return (
    <div className={grid}>
      <LoadingStatus>Loading the members…</LoadingStatus>
      <DashboardSection id="members" title="Members">
        <div className="space-y-5">
          <Skeleton className="block h-12.5 w-full rounded-xl" />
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
        </div>
      </DashboardSection>
      <RolesCard />
    </div>
  );
}
