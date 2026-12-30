import { redirect } from "next/navigation";
import { renterPath, requireLocationOwner } from "@/lib/business-locations";
import { organizationPath } from "@/lib/organizations";
import { getPortalAccounts } from "@/lib/salon/access";
import { personPath } from "@/lib/team-people";

/** A renter's contract and rent are on their page under Team. This address is still in people's bookmarks. */
export default async function BoothRenterPage({ params }: { params: Promise<{ locationId: string; renterId: string }> }) {
  const { locationId, renterId } = await params;
  const { organizationId } = await requireLocationOwner(renterPath(locationId, renterId));
  const account = (await getPortalAccounts(organizationId)).find(({ renter_id }) => renter_id === renterId);
  redirect(account ? personPath(organizationId, account.user_id) : organizationPath(organizationId));
}
