import { requireSection } from "@/lib/organizations";

export default async function ServicesLayout({ children, params }: { children: React.ReactNode; params: Promise<{ organizationId: string }> }) {
  await requireSection((await params).organizationId, "services");
  return children;
}
