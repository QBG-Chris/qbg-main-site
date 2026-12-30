import { notFound } from "next/navigation";
import type { SectionLayoutProps } from "@/components/team-workspace/section-page";
import { managesPeople } from "@/lib/organization-roles";
import { requireSection } from "@/lib/organizations";

/** The page has the person's name as its heading, so this only checks who may open it. */
export default async function TeamMemberLayout({ children, params }: SectionLayoutProps) {
  const { place } = await requireSection((await params).organizationId, "team");
  if (!managesPeople(place.role)) notFound();
  return children;
}
