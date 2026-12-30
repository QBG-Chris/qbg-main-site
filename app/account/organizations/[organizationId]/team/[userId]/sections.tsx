import type { ReactNode } from "react";
import { changePortalLogin, removePerson, setUpRental } from "@/app/account/organizations/person-actions";
import { changeTerms, handOver, invitePeople, withdrawHandover, withdrawInvitation } from "@/app/account/organizations/actions";
import { ActionForm } from "@/components/business-dashboard/action-form";
import { BoothDetails } from "@/components/business-dashboard/booth-details";
import { DashboardSection } from "@/components/business-dashboard/dashboard-ui";
import { Editor } from "@/components/business-dashboard/record-fields";
import { NeedsPro } from "@/components/team-workspace/needs-pro";
import { PersonFields, SalonField } from "@/components/team-workspace/rental-fields";
import { TermsFields } from "@/components/team-workspace/terms-fields";
import { formatRent } from "@/lib/booth-rentals";
import { assignableRoles, canChangePerson, roleLabel } from "@/lib/organization-roles";
import { type MyPlace, type OrganizationMember, type OrganizationPeople, type TeamPlan } from "@/lib/organizations";
import { formatCents, teamCents } from "@/lib/plan";
import type { SalonLocation } from "@/lib/salon/access";
import { hasLeft, setupStatus, type BoothRecord, type TeamPerson } from "@/lib/team-people";
import {
  EMPLOYMENT, hasSeat, isFree, leavingNote, membershipLabel, placeLabel, STANDARD_TERMS, TERM_ROLES, termsOf, type TeamTerms,
} from "@/lib/team-terms";
import { costOf, termRoles } from "../../organization-members";

type Shared = {
  organizationId: string;
  person: TeamPerson;
  plan: TeamPlan | null;
  viewer: { userId: string; role: string };
  /** Whether they have a running contract. Only the owner is told, and the database checks for everyone. */
  isRenting: boolean;
};

const day = new Intl.DateTimeFormat("en-US", { dateStyle: "medium", timeZone: "America/Chicago" });

function Notice({ children }: { children: ReactNode }) {
  return <div className="space-y-3 rounded-lg bg-muted/60 p-3.5 text-sm">{children}</div>;
}

function Facts({ items }: { items: [label: string, value: ReactNode][] }) {
  return (
    <dl className="grid gap-4 text-sm sm:grid-cols-2">
      {items.map(([label, value]) => (
        <div key={label} className="min-w-0 wrap-anywhere">
          <dt className="text-muted-foreground">{label}</dt>
          <dd className="mt-0.5 font-medium">{value}</dd>
        </div>
      ))}
    </dl>
  );
}

/** What stands between someone and the salon portal, with the one thing that puts it right. */
export function PortalNotice({ organizationId, person }: Shared) {
  const { account, member } = person;
  if (!account) return null;
  const waiting = setupStatus(account);
  if (waiting) {
    return (
      <div className="max-w-3xl"><Notice>
        <p><strong>{waiting}</strong> It lets them choose a password{account.role === "booth_renter" && ", sign their contract and pay rent"}.</p>
        <ActionForm action={changePortalLogin.bind(null, organizationId, account.id, "resend")} submitLabel="Resend link" savedLabel="Sent" variant="outline" />
      </Notice></div>
    );
  }
  if (account.status !== "archived") return null;
  return (
    <div className="max-w-3xl"><Notice>
      <p>
        {hasLeft(person) ? <strong>They’re off the team. </strong> : <strong>Their salon portal login is off. </strong>}
        Their contracts and rent stay on record here. {member ? "Turn it back on" : "Bring them back"} to let them sign and pay again.
      </p>
      <ActionForm action={changePortalLogin.bind(null, organizationId, account.id, "restore")} submitLabel={member ? "Turn portal back on" : "Bring them back"} variant="outline" />
    </Notice></div>
  );
}

/** Someone from before there were terms starts from what they are now. */
const startingTerms = ({ role, ...stored }: OrganizationMember): TeamTerms => termsOf({ role, ...stored }) ?? {
  ...STANDARD_TERMS,
  role: TERM_ROLES.find((choice) => choice === role) ?? "stylist",
  employment_type: role === "booth_renter" ? "booth_renter" : "commission",
};

/** Their role on the team, the seat or free account they have, and what's waiting for an answer. */
export function BlendIQSection({ organizationId, person, plan, viewer, isRenting, place, handover, isRentingSalon }: Shared & {
  place: MyPlace; handover: OrganizationPeople["handover"]; isRentingSalon: boolean;
}) {
  const { user_id: userId, name, email, member, offer, account } = person;
  const isViewer = userId === viewer.userId;
  const canChange = member && !isViewer && canChangePerson(viewer.role, member.role);
  const terms = member && termsOf(member);
  const isOffered = member && handover?.user_id === userId;

  return (
    <DashboardSection
      id="blendiq" title="BlendIQ"
      description={member ? "Their role on the team, and who pays for their BlendIQ." : "The app for running a calendar, clients and sales."}
    >
      <div className="space-y-4">
        {member && (
          <Facts items={[
            ["Role", roleLabel(terms?.role ?? member.role)],
            ["Employment", terms ? EMPLOYMENT[terms.employment_type].label : "Not chosen yet"],
            ["Plan", `${membershipLabel(member, isViewer)}${member.has_membership === false && !isFree(member) ? " (not started)" : ""}`],
            ["Takes clients", isFree(member) ? "No" : "Yes"],
            ["Calendar", member.shares_book ? "Shared with the salon" : "Private"],
          ]} />
        )}
        {offer && (
          <Notice>
            <p>
              {new Date(offer.expires_at) <= new Date()
                ? `They didn’t accept in time: ${placeLabel(offer)}. ${member ? "Choose it again to renew the offer." : "Invite them again to renew it."}`
                : `Waiting for them to accept: ${[placeLabel(offer), membershipLabel(offer)].filter(Boolean).join(", ")}. ${member ? "Until then, nothing changes for them." : `It’s open until ${day.format(new Date(offer.expires_at))}.`}`}
            </p>
            {assignableRoles(viewer.role).includes(offer.role) && (
              <ActionForm action={withdrawInvitation.bind(null, organizationId, offer.invitation_id)} submitLabel={member ? "Withdraw offer" : "Withdraw invitation"} variant="outline" />
            )}
          </Notice>
        )}
        {isOffered && (
          <Notice>
            <p>
              You’ve offered them the salon. It’s theirs once they accept, which they can do until {day.format(new Date(handover.expires_at))}.
              Until then, nothing changes.
            </p>
            <ActionForm action={withdrawHandover.bind(null, organizationId)} submitLabel="Keep the salon" variant="outline" />
          </Notice>
        )}

        {canChange && (
          <Editor label="Change role and plan">
            <ActionForm action={changeTerms.bind(null, organizationId, member.member_id)} submitLabel="Save">
              <TermsFields
                roles={termRoles(viewer.role)} initial={startingTerms(member)} cost={costOf(plan)} rents={isRenting}
                current={{
                  sharesBook: member.shares_book ?? false, keepsClients: member.keeps_clients ?? false,
                  billing: member.billing ?? null, hasSeat: hasSeat(member), isFree: isFree(member),
                }}
              />
            </ActionForm>
          </Editor>
        )}
        {canChange && viewer.role === "owner" && member.role === "admin" && !isOffered && (
          <Editor label="Hand the salon over to them">
            <div className="space-y-4">
              <p className="text-sm text-muted-foreground">
                Once {name} accepts, they’re the owner and you’re a manager. Only they can hand it back.
                {((plan?.salon_pays && !plan.is_given) || plan?.needs_payment) && " They add a card of their own for the salon first, and yours comes off."}
                {plan?.is_given && " Your Teams was a gift, so it doesn’t go with the salon. Turn on billing for the salon first."}
                {handover && " This replaces the offer you’ve made to someone else."}
                {isRentingSalon && " You’ll lose access to locations, contracts and booth rent on this site."}
              </p>
              <ActionForm action={handOver.bind(null, organizationId, member.member_id)} submitLabel="Offer them the salon" savedLabel="Offered" variant="destructive" />
            </div>
          </Editor>
        )}

        {!member && (
          <>
            {!offer && (
              <p className="text-sm">
                {name} isn’t on BlendIQ. {account?.role === "booth_renter" ? "They can sign contracts and pay rent without it." : "They only have a salon portal login."}
              </p>
            )}
            {!email ? null
              : account?.status === "pending" ? !offer && <p className="text-sm text-muted-foreground">You can invite them once they’ve used their setup link.</p>
              : place.is_covered === false ? <NeedsPro place={place} what="Inviting people" />
              : (
                <Editor label={offer ? "Invite them again" : "Invite to BlendIQ"}>
                  <ActionForm action={invitePeople.bind(null, organizationId)} submitLabel="Send invitation">
                    <input type="hidden" name="emails" value={email} />
                    <TermsFields
                      roles={termRoles(viewer.role)} cost={costOf(plan)} rents={isRenting}
                      initial={(offer && termsOf(offer)) ?? (account?.role === "booth_renter" ? { ...STANDARD_TERMS, employment_type: "booth_renter", billing: "individual" } : STANDARD_TERMS)}
                    />
                    <p className="text-sm text-muted-foreground">
                      We’ll email {email}. They sign in with the login they have, and accept there or in the BlendIQ app within 14 days. Their contract and rent don’t change.
                    </p>
                  </ActionForm>
                </Editor>
              )}
          </>
        )}
      </div>
    </DashboardSection>
  );
}

/** What the salon keeps about their booth, for the owner. */
export function BoothSection({ person, booth, location }: { person: TeamPerson; booth: BoothRecord; location?: SalonLocation }) {
  const { account, member, phone } = person;
  return (
    <DashboardSection id="booth" title="Booth" description={member ? "Their name and email come from BlendIQ." : undefined}>
      <BoothDetails
        booth={booth} phone={phone} location={location}
        name={!member && account ? { first: account.first_name, last: account.last_name } : undefined}
      />
    </DashboardSection>
  );
}

/** For someone who joined as a booth renter in BlendIQ, and has nowhere to sign a contract or pay yet. */
export function SetUpBooth({ organizationId, person, locations }: { organizationId: string; person: TeamPerson; locations: SalonLocation[] }) {
  const [first = "", ...rest] = person.name.split(/\s+/);
  return (
    <DashboardSection id="booth" title="Booth" description="They’re a booth renter on BlendIQ. Set up their booth to send them a contract and collect rent.">
      <ActionForm action={setUpRental.bind(null, organizationId, person.user_id)} submitLabel="Set up their booth">
        <PersonFields first={first} last={rest.join(" ")} phone />
        <SalonField locations={locations} />
        <p className="text-sm text-muted-foreground">They sign and pay in the salon portal, with the login they use for BlendIQ.</p>
      </ActionForm>
    </DashboardSection>
  );
}

/** One way off the team, from everything at once. */
export function RemoveSection({ organizationId, person, plan, isRenting }: Shared) {
  const { name, member, account, booth, user_id: userId } = person;
  const seat = member && hasSeat(member);
  const every = plan?.every ?? "month";
  const seats = plan?.seats ?? 0;
  const saves = plan && !plan.is_given && teamCents(seats - 1, every) < teamCents(seats, every);
  return (
    <Editor label="Remove from the team">
      {isRenting ? (
        <p className="text-sm text-muted-foreground">
          {name}’s rental contract is still running, so they stay on the team until it ends. To end it now, open it under Rental contracts and set its status to Ended.
        </p>
      ) : (
        <div className="space-y-4">
          <p className="text-sm text-muted-foreground">
            {member && `${name} loses access to this salon right away. ${leavingNote(member)}`}
            {account && ` Their salon portal login is turned off${account.renter_id ? ", and their contracts and rent stay on record here" : ""}.`}
            {Boolean(booth?.outstanding_cents) && ` They still owe ${formatRent(booth!.outstanding_cents)}, and can’t pay it online after this.`}
            {seat && ` Their seat, and the Pro that comes with it, ends${saves ? `: ${formatCents(teamCents(seats - 1, every))} a ${every} instead of ${formatCents(teamCents(seats, every))}` : ""}.`}
            {member?.billing === "individual" && " They keep the plan they pay for themselves."}
          </p>
          <ActionForm action={removePerson.bind(null, organizationId, userId)} submitLabel="Remove from the team" variant="destructive" />
        </div>
      )}
    </Editor>
  );
}
