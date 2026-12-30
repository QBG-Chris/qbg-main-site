import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { ActionForm } from "@/components/business-dashboard/action-form";
import { DashboardSection } from "@/components/business-dashboard/dashboard-ui";
import { Editor } from "@/components/business-dashboard/record-fields";
import { Badge } from "@/components/ui/badge";
import { LoadingStatus, Skeleton } from "@/components/ui/skeleton";
import { InviteFields, type RentingSalon } from "@/components/team-workspace/invite-fields";
import { NeedsPro } from "@/components/team-workspace/needs-pro";
import { OpenPlaces } from "@/components/team-workspace/open-places";
import { formatRent } from "@/lib/booth-rentals";
import { assignableRoles, describeRole, ORGANIZATION_ROLES, roleLabel } from "@/lib/organization-roles";
import {
  organizationPath, type MyPlace, type OrganizationInvitation, type TeamPlan,
} from "@/lib/organizations";
import { describeUnpaid, FREE_ACCOUNTS, formatCents, INCLUDED_SEATS, monthlyPrice, openPlaces } from "@/lib/plan";
import type { SalonLocation } from "@/lib/salon/access";
import type { TeamDirectory } from "@/lib/team-directory";
import { hasLeft, personLabel, personPath, setupStatus, type TeamPerson } from "@/lib/team-people";
import { isFree, membershipLabel, placeLabel, TERM_ROLES, termFields, termsOf, type TermRole } from "@/lib/team-terms";
import { cn } from "@/lib/utils";
import { invitePeople, withdrawInvitation } from "../actions";
import { addPerson } from "../person-actions";

/** What every row needs to know about the page it's on. */
type Organization = {
  organizationId: string;
  viewer: { userId: string; role: string };
  /** The salon's Teams, or null when that couldn't be loaded. */
  plan: TeamPlan | null;
  /** Where booths are rented, or null for a salon without rentals on this site. */
  locations: SalonLocation[] | null;
};

const page = "mt-7 max-w-3xl space-y-6";
const rowClass = "space-y-3 py-5 first:pt-0 last:pb-0";
const rowHeader = "flex flex-wrap items-start justify-between gap-3";
const lastDay = new Intl.DateTimeFormat("en-US", { dateStyle: "medium", timeZone: "America/Chicago" });

const hasExpired = ({ expires_at }: OrganizationInvitation) => new Date(expires_at) <= new Date();
const initials = (name: string) => name.split(/\s+/).slice(0, 2).map(([first]) => first).join("");

/** The roles that someone may give out. A stylist who rents a booth is one by employment, not by role. */
export const termRoles = (mine: string) => TERM_ROLES.filter((role) => assignableRoles(mine).includes(role));
export const costOf = (plan: TeamPlan | null) => ({
  people: plan?.seats, freeAccounts: plan?.free_accounts, every: plan?.every ?? "month", isGiven: plan?.is_given ?? false,
} as const);

export function Avatar({ name }: { name: string }) {
  return (
    <span aria-hidden className="grid size-10 shrink-0 place-items-center rounded-full bg-secondary text-sm font-bold uppercase text-secondary-foreground">
      {initials(name)}
    </span>
  );
}

const personRow = "-mx-2 flex items-start gap-3 rounded-lg px-2 py-4";

/** One person, whatever they have here. Their page has the rest. */
function PersonRow({ person, organizationId, viewer, locations, handover }: Organization & Pick<TeamDirectory, "handover"> & { person: TeamPerson }) {
  const { user_id: id, name, email, member, offer, account, booth } = person;
  const isViewer = id === viewer.userId;
  // Teams always includes the owner, so there's nothing to say about theirs.
  const membership = member && member.role !== "owner" && membershipLabel(member, isViewer);
  const place = booth && [locations?.find((location) => location.id === booth.location_id)?.name, booth.booth].filter(Boolean).join(" · ");
  const waiting = [
    offer && (hasExpired(offer)
      ? `They didn’t accept in time: ${placeLabel(offer)}.`
      : member ? `Waiting for them to accept: ${placeLabel(offer)}.` : "Hasn’t answered the BlendIQ invitation yet."),
    account && setupStatus(account),
    handover?.user_id === id && "You’ve offered them the salon.",
  ].filter(Boolean);
  return (
    <li>
      <Link href={personPath(organizationId, id)} className={cn(personRow, "transition-colors hover:bg-accent/60 focus-visible:outline-2 focus-visible:outline-ring")}>
        <Avatar name={name} />
        <span className="flex min-w-0 flex-1 flex-wrap items-start justify-between gap-x-3 gap-y-2">
          <span className="min-w-0 space-y-1 text-sm text-muted-foreground wrap-anywhere">
            <span className="block text-base font-semibold text-foreground">{name}{isViewer && <span className="font-normal text-muted-foreground"> (you)</span>}</span>
            {email && <span className="block">{email}</span>}
            {membership && <span className="block">{membership}{member && !isFree(member) && member.has_membership === false && " (not started)"}</span>}
            {place && <span className="block">{place}</span>}
            {waiting.map((note) => <span key={String(note)} className="block font-medium text-foreground">{note}</span>)}
          </span>
          <span className="flex flex-wrap items-center gap-2">
            {booth && booth.outstanding_cents > 0 && (
              <Badge variant="outline" className={booth.overdue_cents ? "border-destructive/35 bg-destructive/10 text-destructive" : undefined}>
                {booth.overdue_cents ? `${formatRent(booth.overdue_cents)} overdue` : `${formatRent(booth.outstanding_cents)} due`}
              </Badge>
            )}
            <Badge variant={member?.role === "owner" ? "default" : member ? "secondary" : "outline"}>{personLabel(person)}</Badge>
          </span>
        </span>
        <ArrowUpRight className="mt-1 size-4 shrink-0 text-primary" aria-hidden />
      </Link>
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
            {(terms ? termFields(terms) : [["role", role], ["only_role", "yes"]]).map(([field, value]) => (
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
function Roles({ people, qbg }: { people: TeamPerson[]; qbg: boolean }) {
  return (
    <Editor label="What each role can do">
      <dl className="divide-y divide-border text-sm">
        {ORGANIZATION_ROLES.map((role) => {
          const count = people.filter(({ member }) => member?.role === role).length;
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

/** The salon's plan in a line or two. Billing has the rest. */
function PlanNote({ plan, organizationId }: { plan: TeamPlan; organizationId: string }) {
  const {
    salon_pays: isOn, is_given: isGiven, ends_at: endsAt, needs_payment: owes, seats = 0, every = "month", cents = 0,
    invited_cents: invited, grace_ends_at: graceEndsAt, unpaid_people: unpaid = 0, unpaid_until: unpaidUntil,
  } = plan;
  const warns = owes || unpaid > 0;
  const open = openPlaces(plan);
  const left = `${open.free} of ${FREE_ACCOUNTS} free accounts available`;
  const has = open.seats
    ? `${open.seats} of ${INCLUDED_SEATS} included seats and ${left}`
    : `${seats} bookable ${seats === 1 ? "person" : "people"}, with ${left}`;
  return (
    <div id="plans" className={cn(
      "flex flex-wrap items-center justify-between gap-x-6 gap-y-2 rounded-xl border p-4 text-sm",
      warns ? "border-destructive/35 bg-destructive/10" : "border-border bg-card",
    )}>
      <p role={warns ? "alert" : undefined} className="min-w-0">
        {owes && graceEndsAt ? `The salon’s last payment didn’t go through. Teams stays on until ${planDay.format(new Date(graceEndsAt))}.`
          : owes ? "The salon’s last payment didn’t go through, so Teams is off right now."
          : unpaid > 0 ? describeUnpaid(unpaid, unpaidUntil)
          : !isOn ? `Teams isn’t on. It’s ${monthlyPrice("teams")} a month for the owner and 1 bookable team member.`
          : isGiven ? `${has}, at no cost.`
          : `${has}, for ${formatCents(cents)} a ${every}.`}
        {!warns && isOn && endsAt && ` Teams ends on ${planDay.format(new Date(endsAt))}.`}
        {!warns && isOn && !isGiven && !!invited && ` Open invitations would add ${formatCents(invited)}.`}
      </p>
      <Link href={`${organizationPath(organizationId)}/billing`} className="font-medium text-primary hover:underline">
        {warns ? "Fix the payment" : isOn ? "Open Billing" : "Turn on Teams"}
      </Link>
    </div>
  );
}

/** Everyone at the salon, and the invitations still waiting. `start` is what the address asked to add. */
export function OrganizationMembers({ people, invitations, handover, place, start, ...organization }: Organization & TeamDirectory & {
  place: MyPlace; start?: Pick<RentingSalon, "locationId" | "startsRenting"> & { role?: TermRole };
}) {
  const { organizationId, viewer, plan, locations } = organization;
  const here = people.filter((person) => !hasLeft(person));
  const past = people.filter(hasLeft);
  const needsPro = place.is_covered === false;
  const renting = locations ? { locations, ...start, onlyRents: needsPro } : undefined;
  const row = (person: TeamPerson) => <PersonRow key={person.user_id} person={person} handover={handover} {...organization} />;

  return (
    <div className={page}>
      {needsPro && <NeedsPro place={place} what="Inviting people" />}
      {(!needsPro || renting) && (
        <div id="invite" className="scroll-mt-24">
          <Editor
            // Another kind of place starts the form over.
            key={start?.role} label={!renting ? "Invite people" : needsPro ? "Add a booth renter" : "Add someone"}
            open={start?.startsRenting || Boolean(start?.role)}
          >
            <ActionForm action={(renting ? addPerson : invitePeople).bind(null, organizationId)} submitLabel={renting ? "Add to the team" : "Send invitation"} resetOnSuccess>
              <InviteFields roles={termRoles(viewer.role)} cost={costOf(plan)} salon={renting} role={start?.role} />
              {!renting && (
                <p className="text-sm text-muted-foreground">
                  We’ll email each of them a link to sign in with that address and accept. They can also accept in the BlendIQ app. An invitation is open for 14 days.
                </p>
              )}
            </ActionForm>
          </Editor>
        </div>
      )}
      {plan && <PlanNote plan={plan} organizationId={organizationId} />}
      {invitations.length > 0 && (
        <DashboardSection id="invitations" title="Invitations" description="People who haven’t joined yet.">
          <ul className="divide-y divide-border">
            {invitations.map((invitation) => (
              <InvitationRow key={invitation.invitation_id} invitation={invitation} {...organization} />
            ))}
          </ul>
        </DashboardSection>
      )}
      <DashboardSection
        id="members" title="Members"
        description={viewer.role === "owner" && renting ? "Open someone for their role, contract, booth and rent." : "Open someone to see and change their place on the team."}
      >
        <LoadingStatus>{`Members: ${here.length}. Invitations waiting: ${invitations.length}.`}</LoadingStatus>
        <ul className="-my-4 divide-y divide-border">
          {here.map(row)}
          {!needsPro && <OpenPlaces plan={plan} organizationId={organizationId} />}
        </ul>
      </DashboardSection>
      {past.length > 0 && (
        <Editor label={`Past renters (${past.length})`}>
          <ul className="-my-4 divide-y divide-border">{past.map(row)}</ul>
        </Editor>
      )}
      <Roles people={people} qbg={Boolean(renting)} />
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
        <ul className="-my-4 divide-y divide-border">
          {[1, 2, 3].map((placeholder) => (
            <li key={placeholder} className={personRow}>
              <Skeleton className="size-10 shrink-0 rounded-full" />
              <div className="min-w-0 flex-1 space-y-1">
                <p><Skeleton className="w-32" /></p>
                <p className="text-sm"><Skeleton className="w-48" /></p>
              </div>
              <Skeleton className="h-6.5 w-16 rounded-full" />
              <ArrowUpRight className="mt-1 size-4 shrink-0 text-primary/40" aria-hidden />
            </li>
          ))}
        </ul>
      </DashboardSection>
    </div>
  );
}
