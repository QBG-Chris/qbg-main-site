import type { StoredTerms } from "@/lib/team-terms";

/**
 * The pages of a salon's workspace. The app has the same ones, for the same people, in
 * lib/src/features/team/salon/salon_section.dart. The database checks what each page reads and saves,
 * so this only decides what to offer.
 */
export const SALON_SECTIONS = [
  { id: "overview", label: "Overview" },
  { id: "team", label: "Team" },
  { id: "calendar", label: "Calendar" },
  { id: "clients", label: "Clients" },
  { id: "services", label: "Services" },
  { id: "messaging", label: "Messaging" },
  { id: "inventory", label: "Inventory" },
  { id: "finances", label: "Finances" },
  { id: "billing", label: "Billing" },
  { id: "settings", label: "Settings" },
] as const;
export type SalonSection = (typeof SALON_SECTIONS)[number]["id"];

type Place = { role: string } & StoredTerms;

export const isBoothRenter = ({ role, employment_type }: Place) => role === "booth_renter" || employment_type === "booth_renter";

export function canOpen(place: Place, section: SalonSection) {
  if (place.role === "owner" || place.role === "admin") return true;
  const worksHere = !isBoothRenter(place) && (place.role === "stylist" || place.role === "front_desk");
  switch (section) {
    case "team":
    case "calendar":
      return true;
    case "clients":
      return place.role === "front_desk";
    case "services":
    case "inventory":
      return worksHere;
    case "finances":
      // Their own rent, or their own commission.
      return isBoothRenter(place) || (place.role === "stylist" && place.employment_type === "commission");
    default:
      return false;
  }
}

/** The team is the salon's first page, at the address it has always had. */
export const sectionPath = (organizationId: string, section: SalonSection) =>
  `/account/organizations/${organizationId}${section === "team" ? "" : `/${section}`}`;
