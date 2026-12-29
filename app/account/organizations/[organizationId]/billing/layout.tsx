import { requireSection } from "@/lib/organizations";

export default async function BillingLayout({ children, params }: { children: React.ReactNode; params: Promise<{ organizationId: string }> }) {
  await requireSection((await params).organizationId, "billing");
  return children;
}
