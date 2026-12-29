import { requireSection } from "@/lib/organizations";

export default async function SettingsLayout({ children, params }: { children: React.ReactNode; params: Promise<{ organizationId: string }> }) {
  await requireSection((await params).organizationId, "settings");
  return children;
}
