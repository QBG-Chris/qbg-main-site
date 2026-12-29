import { BoothRenters } from "@/components/business-dashboard/booth-renters";
import { DashboardBackLink } from "@/components/business-dashboard/dashboard-ui";
import { LocationProfile } from "@/components/business-dashboard/location-profile";
import { LOCATIONS_PATH } from "@/lib/business-locations";

export default function LocationLoading() {
  return (
    <>
      <DashboardBackLink href={LOCATIONS_PATH}>Locations</DashboardBackLink>
      <LocationProfile><BoothRenters /></LocationProfile>
    </>
  );
}
