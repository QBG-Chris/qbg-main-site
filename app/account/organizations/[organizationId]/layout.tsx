import { PageHeader } from "@/components/business-dashboard/dashboard-ui";
import { Badge } from "@/components/ui/badge";
import { roleLabel } from "@/lib/organization-roles";
import { requireOrganizationManager } from "@/lib/organizations";

export default async function OrganizationLayout({
  children, params,
}: { children: React.ReactNode; params: Promise<{ organizationId: string }> }) {
  const { membership } = await requireOrganizationManager((await params).organizationId);
  return (
    <>
      <PageHeader eyebrow="Members and roles" title={membership.organizationName} badge={<Badge>{roleLabel(membership.role)}</Badge>} />
      {children}
    </>
  );
}
