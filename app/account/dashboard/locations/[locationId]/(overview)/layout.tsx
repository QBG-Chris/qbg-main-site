import { locationPath, requireLocationOwner } from "@/lib/business-locations";

export default async function LocationLayout({
  children, params,
}: { children: React.ReactNode; params: Promise<{ locationId: string }> }) {
  await requireLocationOwner(locationPath((await params).locationId));
  return children;
}
