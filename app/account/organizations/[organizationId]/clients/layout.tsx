import { requireSection } from "@/lib/organizations";

export default async function ClientsLayout({ children, params }: { children: React.ReactNode; params: Promise<{ organizationId: string }> }) {
  await requireSection((await params).organizationId, "clients");
  return children;
}
