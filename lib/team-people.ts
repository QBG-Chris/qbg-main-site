import type { BoothRenter } from "@/lib/booth-rentals";
import { offerTo, organizationPath, type OrganizationId, type OrganizationInvitation, type OrganizationMember, type OrganizationPeople } from "@/lib/organizations";
import type { SalonAccount } from "@/lib/salon/access";
import { placeLabel } from "@/lib/team-terms";
import { formatRole } from "@/lib/utils";

/** A renter's booth and what they owe, which only the owner may see. */
export type BoothRecord = Pick<BoothRenter, "id" | "booth" | "phone" | "status" | "notes" | "outstanding_cents" | "overdue_cents"> & {
  location_id: string;
};

/**
 * One person at a salon. BlendIQ, the salon portal and their booth all know them by the same sign-in,
 * so `user_id` is who they are and the rest is what they have here.
 */
export type TeamPerson = {
  user_id: string;
  /** From BlendIQ once they're on the team there. Until then, as whoever added them wrote it. */
  name: string;
  email: string | null;
  phone: string | null;
  /** Their place in BlendIQ, or null for someone who only rents a booth. */
  member: OrganizationMember | null;
  /** What BlendIQ is waiting for them to accept: joining, or another role. */
  offer: OrganizationInvitation | null;
  /** Their login to the salon portal, where contracts are signed and rent is paid. Only Quantum Beauty Group has one. */
  account: SalonAccount | null;
  booth: BoothRecord | null;
};

export const personPath = (organizationId: OrganizationId, userId: string) => `${organizationPath(organizationId)}/team/${userId}`;

/** Everyone at the salon, once each, and the invitations to people who aren't there in any other way. */
export function mergePeople(
  { members, invitations }: Pick<OrganizationPeople, "members" | "invitations">, accounts: SalonAccount[] = [], booths: BoothRecord[] = [],
): { people: TeamPerson[]; invitations: OrganizationInvitation[] } {
  const accountOf = new Map(accounts.map((account) => [account.user_id, account]));
  const boothOf = new Map(booths.map((booth) => [booth.id, booth]));
  const person = (user_id: string, member: OrganizationMember | null): TeamPerson => {
    const account = accountOf.get(user_id) ?? null;
    const booth = boothOf.get(account?.renter_id ?? "") ?? null;
    const email = member?.email ?? account?.email ?? null;
    return {
      user_id, member, account, booth, email,
      name: member?.name ?? `${account?.first_name} ${account?.last_name}`,
      phone: booth?.phone || account?.phone || null,
      offer: offerTo({ email }, invitations) ?? null,
    };
  };
  const onTeam = new Set(members.map(({ user_id }) => user_id));
  const people = [
    ...members.map((member) => person(member.user_id, member)),
    ...accounts.filter(({ user_id }) => !onTeam.has(user_id)).map(({ user_id }) => person(user_id, null))
      .sort((a, b) => a.name.localeCompare(b.name)),
  ];
  const offered = new Set(people.map(({ offer }) => offer?.invitation_id));
  return { people, invitations: invitations.filter(({ invitation_id }) => !offered.has(invitation_id)) };
}

/** Someone who was removed. What they signed and paid stays on their page. */
export const hasLeft = ({ member, offer, account }: TeamPerson) => !member && !offer && account?.status === "archived";

/** "Stylist · Commission", or "Booth renter · Rent only" for someone who isn't on BlendIQ. */
export function personLabel({ member, offer, account }: TeamPerson) {
  if (member) return placeLabel(member);
  return `${formatRole(account?.role ?? "")} · ${offer ? "Invited to BlendIQ" : account?.role === "booth_renter" ? "Rent only" : "Not on BlendIQ"}`;
}

/** What someone's salon portal login is waiting on, or null once they've signed in to it. */
export function setupStatus({ status, delivery, setup_expires_at }: SalonAccount) {
  if (status !== "pending") return null;
  if (delivery === "failed") return "Their setup email couldn’t be delivered.";
  if (!setup_expires_at) return "They need a new setup link.";
  if (new Date(setup_expires_at) <= new Date()) return "Their setup link has expired.";
  return delivery === "sent" ? "They’ve been sent a setup link, and haven’t used it yet." : "We couldn’t confirm that their setup email arrived.";
}
