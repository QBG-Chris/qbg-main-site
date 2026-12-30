import "server-only";
import { cache } from "react";
import { notFound } from "next/navigation";
import createClient from "@/app/supabase/server";
import { getCurrentUser, requireUser } from "@/lib/auth";
import { managesPeople, type AssignableRole, type OrganizationRole } from "@/lib/organization-roles";
import type { BillingPeriod } from "@/lib/plan";
import { canOpen, type SalonSection } from "@/lib/salon-sections";
import type { StoredTerms } from "@/lib/team-terms";

export type OrganizationId = string;

export type OrganizationMembership = {
  memberId: string;
  organizationId: OrganizationId;
  organizationName: string;
  /** Lower-cased role as stored, which may be a role not listed in ORGANIZATION_ROLES. */
  role: string;
  joinedAt: string | null;
};

export function normalizeRole(role: unknown) {
  return String(role ?? "")
    .trim()
    .toLowerCase();
}

/** Keep the organization join under the same user-scoped RLS policies.
 * A failed query must not look like an empty list of memberships. */
export const getMyMemberships = cache(async (): Promise<OrganizationMembership[]> => {
  const user = await getCurrentUser();
  if (!user) return [];

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("OrganizationMembers")
    .select(
      "member_id, organization_id, role, created_at, organization:Organizations!inner(organization_name)",
    )
    .eq("user_id", user.id)
    .order("created_at", { ascending: true })
    .returns<
      {
        member_id: string;
        organization_id: string;
        role: string | null;
        created_at: string | null;
        organization: { organization_name: string | null };
      }[]
    >();

  if (error) throw new Error("Unable to load organization memberships.", { cause: error });

  return data.map((member) => ({
    memberId: member.member_id,
    organizationId: member.organization_id,
    organizationName: member.organization.organization_name || "Organization",
    role: normalizeRole(member.role),
    joinedAt: member.created_at,
  }));
});

export const organizationPath = (id: OrganizationId) => `/account/organizations/${id}`;

/**
 * Guard for an organization's members page and actions. Responds 404 to everyone but its
 * owner and managers. The database checks their role again on every read and change.
 */
export async function requireOrganizationManager(organizationId: OrganizationId) {
  const user = await requireUser(organizationPath(organizationId));
  const membership = (await getMyMemberships()).find((mine) => mine.organizationId === organizationId);
  if (!membership || !managesPeople(membership.role)) notFound();
  return { user, membership };
}

/** The signed-in person's place in an organization, with what they agreed to. */
export type MyPlace = StoredTerms & {
  organization_id: OrganizationId;
  name: string | null;
  member_id: string;
  role: OrganizationRole;
  shares_book: boolean;
  /** Whether clients they see are the salon's as well. */
  keeps_clients?: boolean;
  /** Whether the salon has Teams, paid for or given to its owner. */
  has_teams?: boolean;
  /** Whether the team's pages are open to them. Someone who takes clients also needs their Pro to have started. */
  is_covered?: boolean;
  logo_path?: string | null;
  brand_color?: string | null;
};

/** Guard for what everyone on a team may open. Responds 404 to everyone else. */
export async function requireOrganizationMember(organizationId: OrganizationId) {
  const user = await requireUser(organizationPath(organizationId));
  const place = (await getMyTeam()).teams.find((mine) => mine.organization_id === organizationId);
  if (!place) notFound();
  return { user, place };
}

/** Guard for one page of a salon's workspace. The database checks again what the page reads and saves. */
export async function requireSection(organizationId: OrganizationId, section: SalonSection) {
  const mine = await requireOrganizationMember(organizationId);
  if (!canOpen(mine.place, section)) notFound();
  return mine;
}

/** Managers see everyone's terms, and others only their own. */
export type OrganizationMember = StoredTerms & {
  member_id: string;
  user_id: string;
  name: string;
  email: string | null;
  role: OrganizationRole;
  /** Whether their Pro has started. Null for someone who doesn't need one. */
  has_membership?: boolean | null;
  keeps_clients?: boolean;
  shares_book?: boolean;
};

/** Someone who hasn't joined yet, or a member who was offered another role. */
export type OrganizationInvitation = StoredTerms & {
  invitation_id: string;
  email: string;
  role: AssignableRole;
  expires_at: string;
};

export type OrganizationPeople = {
  members: OrganizationMember[];
  invitations: OrganizationInvitation[];
  /** For the owner: who they've offered the salon to, and hasn't answered yet. */
  handover?: { user_id: string; expires_at: string } | null;
};

/** The role a member was offered and hasn't accepted yet, which is an invitation to their own address. */
export function offerTo({ email }: Pick<OrganizationMember, "email">, invitations: OrganizationInvitation[]) {
  const address = email?.trim().toLowerCase();
  return invitations.find((invitation) => invitation.email === address);
}

/** Row-level security only shows people their own membership, so the rest comes from a team function. */
export async function getOrganizationPeople(organizationId: OrganizationId): Promise<OrganizationPeople> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("team_people", { p_organization_id: organizationId });
  if (error) throw new Error("Unable to load the organization’s members.", { cause: error });
  return data;
}

/** The salon's Teams. `needs_payment` and what it costs are only told to the people who run it. */
export type TeamPlan = {
  /** Whether it's on, paid for or not. */
  salon_pays: boolean;
  /** Nobody pays for it: it was given to the owner. */
  is_given?: boolean;
  ends_at: string | null;
  needs_payment: boolean;
  /** Until when it stays on although the last payment failed. Null once it's off. */
  grace_ends_at?: string | null;
  /** People the salon's card couldn't be charged for, and until when they have Pro anyway. */
  unpaid_people?: number;
  unpaid_until?: string | null;
  people: number;
  /** Whether the person asking uses one of its seats. */
  covers_me?: boolean;
  /** How many bookable people it covers with its owner, or will once it's on. */
  seats?: number;
  /** Seats that people were invited to and haven't answered about yet. */
  invited?: number;
  /** Accounts that don't take clients, with the ones that have been offered. */
  free_accounts?: number;
  every?: BillingPeriod;
  /** What all of it costs each month or year. */
  cents?: number;
  /** What open invitations would add to that. */
  invited_cents?: number;
};
/** Null when it can't be loaded, so that the page never says someone else pays when it doesn't know. */
export async function getTeamPlan(organizationId: OrganizationId): Promise<TeamPlan | null> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("team_plan", { p_organization_id: organizationId });
  if (error) console.error("Unable to load who pays for a team.", error);
  return error ? null : data;
}

/** An invitation waiting for the signed-in person. `current_role` is set when they're already a member. */
export type MyInvitation = StoredTerms & {
  /** Whether they have a Pro of their own already. */
  has_plan?: boolean;
  invitation_id: string;
  organization_id: string;
  name: string | null;
  role: AssignableRole;
  current_role: OrganizationRole | null;
  invited_by: string;
  invited_by_email: string | null;
};

/** A salon whose owner wants the signed-in person to take it over. */
export type MyHandover = {
  organization_id: string;
  name: string | null;
  offered_by: string;
  offered_by_email: string | null;
  /** The salon is being charged, so accepting it takes a card of their own. */
  needs_card: boolean;
};

/** Every salon the signed-in person is in, and what's waiting for their answer. */
export const getMyTeam = cache(async (): Promise<{ teams: MyPlace[]; invitations: MyInvitation[]; handovers?: MyHandover[] }> => {
  if (!(await getCurrentUser())) return { teams: [], invitations: [], handovers: [] };
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("team_overview");
  if (error) throw new Error("Unable to load your teams and invitations.", { cause: error });
  return data;
});

export const getMyInvitations = async () => (await getMyTeam()).invitations;
export const getMyHandovers = async () => (await getMyTeam()).handovers ?? [];

/** Where someone answers one invitation. Its email leads here. */
export const invitationPath = (id: string) => `/account/invitations/${id}`;
