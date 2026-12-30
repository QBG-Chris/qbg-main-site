import type { Metadata } from "next";
import { managesPeople } from "@/lib/organization-roles";
import { getOrganizationPeople, getTeamPlan, requireOrganizationMember } from "@/lib/organizations";
import { getTeamDirectory } from "@/lib/team-directory";
import { MyMembership } from "../my-membership";
import { OrganizationMembers } from "../organization-members";

export const metadata: Metadata = { title: "Team" };

export default async function OrganizationPage({ params, searchParams }: {
  params: Promise<{ organizationId: string }>; searchParams: Promise<{ rents?: string }>;
}) {
  const [{ organizationId }, { rents }] = await Promise.all([params, searchParams]);
  const { user, place } = await requireOrganizationMember(organizationId);
  if (!managesPeople(place.role)) {
    const [{ members }, plan] = await Promise.all([getOrganizationPeople(organizationId), getTeamPlan(organizationId)]);
    return <MyMembership place={place} members={members} plan={plan} userId={user.id} />;
  }
  const [directory, plan] = await Promise.all([getTeamDirectory(organizationId), getTeamPlan(organizationId)]);
  return (
    <OrganizationMembers
      {...directory}
      place={place}
      plan={plan}
      viewer={{ userId: user.id, role: place.role }}
      organizationId={organizationId}
      // A salon's page leads here to add a renter to it.
      start={rents ? { startsRenting: true, locationId: directory.locations?.find(({ id }) => id === rents)?.id } : undefined}
    />
  );
}
