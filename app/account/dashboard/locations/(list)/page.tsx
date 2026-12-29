import type { Metadata } from "next";
import { Locations } from "@/components/business-dashboard/locations";
import { getBusinessLocations, LOCATIONS_PATH, requireLocationOwner } from "@/lib/business-locations";

export const metadata: Metadata = { title: "Locations" };

export default async function LocationsPage() {
  return <Locations locations={await getBusinessLocations(await requireLocationOwner(LOCATIONS_PATH))} />;
}
