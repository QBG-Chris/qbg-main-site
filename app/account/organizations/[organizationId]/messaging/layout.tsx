import { requireSection } from "@/lib/organizations";

export default async function MessagingLayout({ children, params }: { children: React.ReactNode; params: Promise<{ organizationId: string }> }) {
  await requireSection((await params).organizationId, "messaging");
  return children;
}
