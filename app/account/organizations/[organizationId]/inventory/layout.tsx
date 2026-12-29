import { requireSection } from "@/lib/organizations";

export default async function InventoryLayout({ children, params }: { children: React.ReactNode; params: Promise<{ organizationId: string }> }) {
  await requireSection((await params).organizationId, "inventory");
  return children;
}
