import "server-only";
import type { User } from "@supabase/supabase-js";
import {
  BUSINESS_DASHBOARD_PATH, getBusinessDashboardContext, getBusinessDashboardMembership,
} from "@/lib/business-dashboard";
import { getLocationNames, locationPath } from "@/lib/business-locations";
import { managesPeople } from "@/lib/organization-roles";
import { getMyInvitations, getMyMemberships, organizationPath } from "@/lib/organizations";
import { managesSalon, mySalonAccount, PORTAL_PATH, ROSTER_PATH } from "@/lib/salon/access";

export type AccountMenuLink = {
  href: string;
  label: string;
  icon: "account" | "billing" | "dashboard" | "onboarding" | "members" | "salon" | "location" | "portal" | "rent" | "team";
  /** How many things there are waiting for an answer. */
  waiting?: number;
};
export type AccountMenuGroup = { label: string; links: AccountMenuLink[] };

/** The menu is on every account page, so a part that can't load is left out rather than failing the page. */
function optional<T>(name: string, load: Promise<T>) {
  return load.catch((error) => {
    console.error(`Unable to load ${name} for the account menu.`, error);
    return null;
  });
}

async function myLocations() {
  const membership = await getBusinessDashboardMembership();
  return membership?.role === "owner" ? getLocationNames(await getBusinessDashboardContext()) : [];
}

/**
 * The account areas this person can open. This only decides what the menu offers. Each page
 * and action checks access itself, so keep the conditions here the same as theirs.
 */
export async function getAccountMenu(user: User): Promise<AccountMenuGroup[]> {
  const [memberships, business, locations, invitations, salon] = await Promise.all([
    optional("organizations", getMyMemberships()),
    optional("the business dashboard", getBusinessDashboardMembership()),
    optional("locations", myLocations()),
    optional("invitations", getMyInvitations()),
    optional("salon access", mySalonAccount(user.id)),
  ]);

  const groups: AccountMenuGroup[] = [{
    label: "Account",
    links: [
      { href: "/account", label: "Overview", icon: "account", waiting: invitations?.length },
      { href: "/account/billing", label: "BlendIQ billing", icon: "billing" },
    ],
  }];

  if (business) {
    const links: AccountMenuLink[] = [{ href: BUSINESS_DASHBOARD_PATH, label: "Dashboard", icon: "dashboard" }];
    if (managesSalon(business.role)) links.push({ href: ROSTER_PATH, label: "Salon onboarding", icon: "onboarding" });
    if (managesPeople(business.role)) {
      links.push({ href: organizationPath(business.organizationId), label: "Members and roles", icon: "members" });
    }
    groups.push({ label: "Business", links });
  }

  if (locations?.length) {
    groups.push({
      label: "Locations",
      links: locations.map(({ id, name, kind }) => ({
        href: locationPath(id), label: name, icon: kind === "salon" ? "salon" : "location",
      })),
    });
  }

  if (salon) {
    const links: AccountMenuLink[] = [{ href: PORTAL_PATH, label: "Salon portal", icon: "portal" }];
    if (salon.role === "booth_renter") links.push({ href: `${PORTAL_PATH}/billing`, label: "Booth rent billing", icon: "rent" });
    groups.push({ label: "Salon", links });
  }

  // The QBG team is already under Business.
  const teams = memberships?.filter(({ organizationId }) =>
    organizationId !== business?.organizationId || !managesPeople(business.role));
  if (teams?.length) {
    groups.push({
      label: "Your teams",
      links: teams.map(({ organizationId, organizationName }) => ({
        href: organizationPath(organizationId), label: organizationName, icon: "team",
      })),
    });
  }

  return groups;
}
