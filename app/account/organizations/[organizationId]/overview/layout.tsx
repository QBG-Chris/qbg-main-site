import { requireSection } from "@/lib/organizations";

export default async function OverviewLayout({ children, params }: { children: React.ReactNode; params: Promise<{ organizationId: string }> }) {
  await requireSection((await params).organizationId, "overview");
  return children;
}
