import type { Metadata } from "next";
import { BoothRenters } from "@/components/business-dashboard/booth-renters";
import { DashboardBackLink } from "@/components/business-dashboard/dashboard-ui";
import { LocationProfile } from "@/components/business-dashboard/location-profile";
import { getBoothRenters, LOCATIONS_PATH, renterPath, requireBusinessLocation } from "@/lib/business-locations";
import { organizationPath } from "@/lib/organizations";
import { getTeamDirectory } from "@/lib/team-directory";
import { personPath } from "@/lib/team-people";

export const metadata: Metadata = { title: "Location" };

/** The salon's renters by the name they have under Team, which is where each of them opens. */
async function getRenters(context: Awaited<ReturnType<typeof requireBusinessLocation>>) {
  const { organizationId, location } = context;
  const [renters, { people }] = await Promise.all([getBoothRenters(context), getTeamDirectory(organizationId)]);
  const personOf = new Map(people.map((person) => [person.account?.renter_id, person]));
  return renters.map((renter) => {
    const person = personOf.get(renter.id);
    return {
      ...renter, name: person?.name ?? renter.name,
      href: person ? personPath(organizationId, person.user_id) : renterPath(location.id, renter.id),
    };
  });
}

export default async function LocationDashboardPage({ params }: { params: Promise<{ locationId: string }> }) {
  const { locationId } = await params;
  const context = await requireBusinessLocation(locationId);
  const { location } = context;
  return (
    <>
      <DashboardBackLink href={LOCATIONS_PATH}>Locations</DashboardBackLink>
      <LocationProfile location={location}>
        {location.kind === "salon" && <BoothRenters location={location} renters={await getRenters(context)} teamHref={organizationPath(context.organizationId)} />}
      </LocationProfile>
    </>
  );
}
