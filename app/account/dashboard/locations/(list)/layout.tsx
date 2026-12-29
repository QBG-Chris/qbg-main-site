import { PageHeader } from "@/components/business-dashboard/dashboard-ui";
import { LOCATIONS_PATH, requireLocationOwner } from "@/lib/business-locations";

export default async function LocationsLayout({ children }: { children: React.ReactNode }) {
  const { membership } = await requireLocationOwner(LOCATIONS_PATH);
  return (
    <>
      <PageHeader eyebrow={membership.organizationName} title="Locations">
        <p className="mt-2 text-muted-foreground">Open one for its booth renters, contracts and rent.</p>
      </PageHeader>
      {children}
    </>
  );
}
