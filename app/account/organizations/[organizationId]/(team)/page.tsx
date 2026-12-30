import type { Metadata } from "next";
import { managesPeople } from "@/lib/organization-roles";
import { getOrganizationPeople, getTeamPlan, requireOrganizationMember } from "@/lib/organizations";
import { getTeamDirectory } from "@/lib/team-directory";
import { MyMembership } from "../my-membership";
import { OrganizationMembers, termRoles } from "../organization-members";

export const metadata: Metadata = { title: "Team" };

export default async function OrganizationPage({ params, searchParams }: {
  params: Promise<{ organizationId: string }>; searchParams: Promise<{ rents?: string; invite?: string }>;
}) {
  const [{ organizationId }, { rents, invite }] = await Promise.all([params, searchParams]);
  const { user, place } = await requireOrganizationMember(organizationId);
  if (!managesPeople(place.role)) {
    const [{ members }, plan] = await Promise.all([getOrganizationPeople(organizationId), getTeamPlan(organizationId)]);
    return <MyMembership place={place} members={members} plan={plan} userId={user.id} />;
  }
  const [directory, plan] = await Promise.all([getTeamDirectory(organizationId), getTeamPlan(organizationId)]);
  const role = termRoles(place.role).find((option) => option === invite);
  return (
    <OrganizationMembers
      {...directory}
      place={place}
      plan={plan}
      viewer={{ userId: user.id, role: place.role }}
      organizationId={organizationId}
      // A salon's page leads here to add a renter to it, and an open place to fill it.
      start={rents ? { startsRenting: true, locationId: directory.locations?.find(({ id }) => id === rents)?.id } : role && { role }}
    />
  );
}
