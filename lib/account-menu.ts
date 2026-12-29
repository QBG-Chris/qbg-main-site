import "server-only";
import type { User } from "@supabase/supabase-js";
import { getBusinessDashboardMembership } from "@/lib/business-dashboard";
import { LOCATIONS_PATH } from "@/lib/business-locations";
import { getMyInvitations, getMyTeam, type MyPlace } from "@/lib/organizations";
import { managesSalon, mySalonAccount, PORTAL_PATH, ROSTER_PATH } from "@/lib/salon/access";
import { canOpen, SALON_SECTIONS, sectionPath, type SalonSection } from "@/lib/salon-sections";

export type AccountMenuLink = {
  href: string;
  /** The same words as the page's own heading. */
  label: string;
  icon: "account" | "plan" | "locations" | "onboarding" | "portal" | "rent" | SalonSection;
  /** How many things there are waiting for an answer. */
  waiting?: number;
  /** Sets this link and the ones after it apart from those before. */
  divided?: boolean;
};
export type AccountMenuGroup = {
  id: string;
  /** Left out for the person's own pages, which come first. */
  label?: string;
  links: AccountMenuLink[];
  /** Whether it's a business. With more than one, each can be folded away. */
  isWorkspace?: boolean;
};

/** The menu is on every account page, so a part that can't load is left out rather than failing the page. */
function optional<T>(name: string, load: Promise<T>) {
  return load.catch((error) => {
    console.error(`Unable to load ${name} for the account menu.`, error);
    return null;
  });
}

/** Where a long list of sections gets a line: before what the salon offers, and before its money and settings. */
const DIVIDED: SalonSection[] = ["services", "finances"];

function sectionLinks(place: MyPlace): AccountMenuLink[] {
  const sections = SALON_SECTIONS.filter(({ id }) => canOpen(place, id));
  return sections.map(({ id, label }) => ({
    href: sectionPath(place.organization_id, id), label, icon: id,
    ...(sections.length > 6 && DIVIDED.includes(id) && { divided: true }),
  }));
}

/**
 * The account areas this person can open, all in one menu. It only decides what to offer. Each page
 * and action checks access itself, so keep the conditions here the same as theirs.
 */
export async function getAccountMenu(user: User): Promise<AccountMenuGroup[]> {
  const [team, business, invitations, salon] = await Promise.all([
    optional("salons", getMyTeam()),
    optional("the business", getBusinessDashboardMembership()),
    optional("invitations", getMyInvitations()),
    optional("salon access", mySalonAccount(user.id)),
  ]);
  const places = team?.teams ?? [];

  const groups: AccountMenuGroup[] = [{
    id: "account",
    links: [
      { href: "/account", label: "Account", icon: "account", waiting: invitations?.length },
      { href: "/account/billing", label: "BlendIQ plan", icon: "plan" },
    ],
  }];

  // Quantum Beauty Group's own salon, which has locations and portal logins on this site as well.
  if (business) {
    const place = places.find(({ organization_id: id }) => id === business.organizationId);
    const links = place ? sectionLinks(place) : [];
    // Onboarding goes right after the team and locations right before it, or first if the sections couldn't load.
    const afterTeam = links.findIndex(({ icon }) => icon === "team") + 1;
    if (managesSalon(business.role)) links.splice(afterTeam, 0, { href: ROSTER_PATH, label: "Salon onboarding", icon: "onboarding" });
    if (business.role === "owner") links.splice(Math.max(afterTeam - 1, 0), 0, { href: LOCATIONS_PATH, label: "Locations", icon: "locations" });
    if (links.length) groups.push({ id: business.organizationId, label: "Business", links, isWorkspace: true });
  }

  for (const place of places) {
    if (place.organization_id === business?.organizationId) continue;
    groups.push({ id: place.organization_id, label: place.name || "Organization", links: sectionLinks(place), isWorkspace: true });
  }

  if (salon) {
    const links: AccountMenuLink[] = [{ href: PORTAL_PATH, label: "Salon portal", icon: "portal" }];
    if (salon.role === "booth_renter") links.push({ href: `${PORTAL_PATH}/billing`, label: "Booth rent billing", icon: "rent" });
    groups.push({ id: "portal", label: "Salon", links });
  }

  return groups;
}
