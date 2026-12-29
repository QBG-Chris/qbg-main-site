import { PageHeader } from "@/components/business-dashboard/dashboard-ui";
import { SectionNav } from "@/components/team-workspace/section-nav";
import { Badge } from "@/components/ui/badge";
import { requireOrganizationMember } from "@/lib/organizations";
import { canOpen, SALON_SECTIONS, sectionPath } from "@/lib/salon-sections";
import { placeLabel } from "@/lib/team-terms";

/** Everyone on the team can open the workspace. Each page in it that not everyone may see checks that in a layout of its own. */
export default async function OrganizationLayout({
  children, params,
}: { children: React.ReactNode; params: Promise<{ organizationId: string }> }) {
  const { organizationId } = await params;
  const { place } = await requireOrganizationMember(organizationId);
  return (
    <>
      <PageHeader eyebrow="Your salon" title={place.name || "Organization"} badge={<Badge>{placeLabel(place)}</Badge>} />
      <SectionNav
        links={SALON_SECTIONS.filter(({ id }) => canOpen(place, id))
          .map(({ id, label }) => ({ href: sectionPath(organizationId, id), label }))}
      />
      {children}
    </>
  );
}
