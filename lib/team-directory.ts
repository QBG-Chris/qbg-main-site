import "server-only";
import { getBusinessDashboardMembership } from "@/lib/business-dashboard";
import { getOrganizationPeople, type OrganizationId, type OrganizationPeople } from "@/lib/organizations";
import { getPortalAccounts, getSalonLocations, managesSalon, type SalonLocation } from "@/lib/salon/access";
import { mergePeople, type BoothRecord, type TeamPerson } from "@/lib/team-people";
import createClient from "@/app/supabase/server";

export type TeamDirectory = Omit<OrganizationPeople, "members"> & {
  people: TeamPerson[];
  /** Where booths are rented. Null for a salon without contracts and rent on this site. */
  locations: SalonLocation[] | null;
};

/** What each booth renter owes. Row-level security only answers the owner. */
async function getBooths(organizationId: OrganizationId): Promise<BoothRecord[]> {
  const supabase = await createClient();
  const { data, error } = await supabase.from("booth_renter_balances")
    .select("id,location_id,booth,phone,status,notes,outstanding_cents,overdue_cents")
    .eq("organization_id", organizationId).returns<BoothRecord[]>();
  if (error) throw new Error("Unable to load the salon’s booths.", { cause: error });
  return data;
}

/**
 * Everyone at a salon, for the people who run it. BlendIQ's team comes first. For Quantum Beauty
 * Group, it adds each person's salon portal login and booth, and the renters who aren't on BlendIQ.
 */
export async function getTeamDirectory(organizationId: OrganizationId): Promise<TeamDirectory> {
  const business = await getBusinessDashboardMembership();
  const role = business?.organizationId === organizationId && managesSalon(business.role) ? business.role : null;
  const [{ members, ...team }, accounts, booths, locations] = await Promise.all([
    getOrganizationPeople(organizationId),
    role ? getPortalAccounts(organizationId) : [],
    role === "owner" ? getBooths(organizationId) : [],
    role ? getSalonLocations(organizationId) : null,
  ]);
  return { ...team, ...mergePeople({ members, invitations: team.invitations }, accounts, booths), locations };
}
