import type { Metadata } from "next";
import { BoothRenters } from "@/components/business-dashboard/booth-renters";
import { DashboardBackLink } from "@/components/business-dashboard/dashboard-ui";
import { LocationProfile } from "@/components/business-dashboard/location-profile";
import { getBoothRenters, LOCATIONS_PATH, requireBusinessLocation } from "@/lib/business-locations";

export const metadata: Metadata = { title: "Location" };

export default async function LocationDashboardPage({ params }: { params: Promise<{ locationId: string }> }) {
  const { locationId } = await params;
  const context = await requireBusinessLocation(locationId);
  const { location } = context;
  return (
    <>
      <DashboardBackLink href={LOCATIONS_PATH}>Locations</DashboardBackLink>
      <LocationProfile location={location}>
        {location.kind === "salon" && <BoothRenters location={location} renters={await getBoothRenters(context)} />}
      </LocationProfile>
    </>
  );
}
