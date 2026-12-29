import type { Metadata } from "next";
import { getBusinessDashboardMembership } from "@/lib/business-dashboard";
import { managesPeople } from "@/lib/organization-roles";
import { getOrganizationPeople, getTeamPlan, requireOrganizationMember } from "@/lib/organizations";
import { MyMembership } from "../my-membership";
import { OrganizationMembers } from "../organization-members";

export const metadata: Metadata = { title: "Team" };

export default async function OrganizationPage({ params }: { params: Promise<{ organizationId: string }> }) {
  const { organizationId } = await params;
  const { user, place } = await requireOrganizationMember(organizationId);
  const [people, plan, dashboard] = await Promise.all([
    getOrganizationPeople(organizationId),
    getTeamPlan(organizationId),
    getBusinessDashboardMembership(),
  ]);
  if (!managesPeople(place.role)) return <MyMembership place={place} members={people.members} plan={plan} userId={user.id} />;
  return (
    <OrganizationMembers
      {...people}
      place={place}
      plan={plan}
      viewer={{ userId: user.id, role: place.role }}
      organizationId={organizationId}
      qbg={dashboard?.organizationId === organizationId}
    />
  );
}
