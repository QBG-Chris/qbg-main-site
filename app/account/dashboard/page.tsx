import { redirect } from "next/navigation";
import { requireBusinessDashboardAccess } from "@/lib/business-dashboard";
import { managesPeople } from "@/lib/organization-roles";
import { sectionPath } from "@/lib/salon-sections";

/** The business has one overview, in its workspace. This address is still in people's bookmarks. */
export default async function BusinessDashboardPage() {
  const { membership } = await requireBusinessDashboardAccess();
  redirect(sectionPath(membership.organizationId, managesPeople(membership.role) ? "overview" : "team"));
}
