import type { SectionLayoutProps } from "@/components/team-workspace/section-page";
import { requireSection } from "@/lib/organizations";

/** The page has the client's name as its heading, so this only checks who may open it. */
export default async function ClientLayout({ children, params }: SectionLayoutProps) {
  await requireSection((await params).organizationId, "clients");
  return children;
}
