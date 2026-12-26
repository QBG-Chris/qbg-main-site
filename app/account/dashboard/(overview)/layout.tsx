import { PageHeader } from "@/components/business-dashboard/dashboard-ui";
import { Badge } from "@/components/ui/badge";
import { requireBusinessDashboardAccess } from "@/lib/business-dashboard";
import { roleLabel } from "@/lib/organization-roles";

export default async function BusinessDashboardLayout({ children }: { children: React.ReactNode }) {
  const { membership } = await requireBusinessDashboardAccess();
  return (
    <>
      <PageHeader eyebrow="Business dashboard" title={membership.organizationName} badge={<Badge>{roleLabel(membership.role)}</Badge>} />
      {children}
    </>
  );
}
