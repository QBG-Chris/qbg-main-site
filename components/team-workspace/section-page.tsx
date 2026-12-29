import type { ReactNode } from "react";
import { PageHeader } from "@/components/business-dashboard/dashboard-ui";
import { managesPeople } from "@/lib/organization-roles";
import { requireSection } from "@/lib/organizations";
import { SALON_SECTIONS, type SalonSection } from "@/lib/salon-sections";
import { NeedsPro } from "@/components/team-workspace/needs-pro";

export type SectionLayoutProps = { children: ReactNode; params: Promise<{ organizationId: string }> };

/**
 * What opens without Pro, so nobody is stuck: leaving the team, turning billing on and closing the
 * salon. The database checks the rest as well.
 */
const ALWAYS_OPEN: SalonSection[] = ["team", "billing", "settings"];

/** The layout of one page in a salon's workspace: who may open it, and a heading that matches the menu. */
export async function SectionPage({ section, children, params }: SectionLayoutProps & { section: SalonSection }) {
  const { place } = await requireSection((await params).organizationId, section);
  const { label, about } = SALON_SECTIONS.find(({ id }) => id === section)!;
  return (
    <>
      <PageHeader eyebrow={place.name || "Organization"} title={label}>
        {/* These describe the page as the people who run the salon see it. Others see their own part. */}
        {managesPeople(place.role) && <p className="mt-2 text-muted-foreground">{about}</p>}
      </PageHeader>
      {place.is_covered === false && !ALWAYS_OPEN.includes(section) ? <NeedsPro place={place} /> : children}
    </>
  );
}
