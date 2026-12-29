import { roleLabel, type OrganizationRole } from "@/lib/organization-roles";
import { priceOf } from "@/lib/plan";
import { formText } from "@/lib/utils";

/**
 * The three things a salon chooses for each person on its team. The shared database checks and applies
 * them, in BlendIQ's `member_terms` migration. The app has the same choices and words in
 * lib/src/features/team/member_terms.dart, so change them together: accepting an invitation is
 * agreeing to what they say. Everyone on a team has Pro, whoever pays for it.
 */
export const EMPLOYMENT_TYPES = ["commission", "booth_renter"] as const;
export type EmploymentType = (typeof EMPLOYMENT_TYPES)[number];
export const TERM_ROLES = ["stylist", "front_desk", "admin"] as const;
export type TermRole = (typeof TERM_ROLES)[number];
export const BILLING_CHOICES = ["organization", "individual"] as const;
export type BillingChoice = (typeof BILLING_CHOICES)[number];

export type TeamTerms = {
  role: TermRole;
  employment_type: EmploymentType;
  billing: BillingChoice;
};

/** The terms as the database adds them to a member or an invitation. Both are empty for one from before them. */
export type StoredTerms = {
  employment_type?: EmploymentType | null;
  billing?: BillingChoice | null;
};

export const STANDARD_TERMS: TeamTerms = {
  role: "stylist", employment_type: "commission", billing: "organization",
};

export const EMPLOYMENT: Record<EmploymentType, { label: string; summary: string }> = {
  commission: {
    label: "Commission",
    summary: "Works for the salon. Clients they see here are the salon’s, on its services, prices and calendar.",
  },
  booth_renter: {
    label: "Booth renter",
    summary: "Runs their own business. Their clients, sales and prices stay private, and the team only sees when they’re busy.",
  },
};

export const TERM_ROLE_SUMMARIES: Record<TermRole, string> = {
  stylist: "Takes clients on a calendar of their own.",
  front_desk: "Books, moves and cancels appointments for the stylists. Doesn’t see sales.",
  admin: "Runs the team, its settings and everyone’s calendar, and sees the salon’s clients and sales.",
};

export const BILLING_LABELS: Record<BillingChoice, string> = { organization: "Organization", individual: "Individual" };

const oneOf = <T extends string>(options: readonly T[], value: unknown) => options.find((option) => option === value);

/** The terms of a member or an invitation, or null for one that only has a role. */
export function termsOf({ role, employment_type, billing }: { role: string } & StoredTerms): TeamTerms | null {
  // A stylist who rents a booth is stored with a role of their own.
  const shown = oneOf(TERM_ROLES, role === "booth_renter" ? "stylist" : role);
  return shown && employment_type && billing ? { role: shown, employment_type, billing } : null;
}

/** Commission is always the salon's to pay for, whatever was chosen before it. */
export const withRules = (terms: TeamTerms): TeamTerms =>
  terms.employment_type === "commission" ? { ...terms, billing: "organization" } : terms;

/** The terms someone chose in a form, or null when one of them is missing. The database checks them again. */
export function termsFrom(form: FormData): TeamTerms | null {
  const role = oneOf(TERM_ROLES, formText(form, "role"));
  const employment_type = oneOf(EMPLOYMENT_TYPES, formText(form, "employment_type"));
  // The choice is locked for commission, and browsers leave a locked field out.
  const billing = employment_type === "commission" ? "organization" : oneOf(BILLING_CHOICES, formText(form, "billing"));
  return role && employment_type && billing ? { role, employment_type, billing } : null;
}

/** The only membership the database takes for someone on a team. */
export const TEAM_MEMBERSHIP = "pro";

/** For the database functions that save them. */
export const termArguments = ({ role, employment_type, billing }: TeamTerms) => ({
  p_role: role, p_employment_type: employment_type, p_membership: TEAM_MEMBERSHIP, p_billing: billing,
});

/**
 * Whether the salon pays for someone, or will once its billing is on. Someone from before there were
 * terms only counts once it pays.
 */
export const hasSeat = ({ billing }: StoredTerms, isPaying: boolean) => (billing ? billing === "organization" : isPaying);

/** Whether the salon sees their calendar and sales, and their clients are its own as well. */
export const sharesBook = ({ role, employment_type }: TeamTerms) => employment_type === "commission" && role !== "front_desk";

/** "Stylist · Commission", or only the role without terms. */
export function placeLabel(row: { role: string } & StoredTerms) {
  const terms = termsOf(row);
  return terms ? `${roleLabel(terms.role)} · ${EMPLOYMENT[terms.employment_type].label}` : roleLabel(row.role);
}

/** "Pro, paid by the salon", or null for someone from before there was a choice of who pays. */
export function membershipLabel({ billing }: StoredTerms, isViewer = false) {
  if (!billing) return null;
  return `Pro, ${billing === "organization" ? "paid by the salon" : isViewer ? "you pay for it" : "pays for it themselves"}`;
}

/** What someone agrees to by accepting these terms. */
export function agreement(terms: TeamTerms): string[] {
  const role = {
    admin: "You can manage the team and the salon’s settings, book for everyone, and see its clients and sales.",
    front_desk: "You can see, book, move and cancel the stylists’ appointments, and look up the salon’s clients.",
    stylist: "You take clients on a calendar of your own.",
  }[terms.role];
  if (sharesBook(terms)) {
    return [
      role,
      "From today, the owner, managers and assistants can see, book, move and cancel your appointments, with their prices and notes. To book, they can look up your clients’ names and phone numbers.",
      "Clients with a visit from today on are the salon’s. It sees their contact details and those visits, and keeps that record if you leave. Everything in your own book stays there too.",
      "The salon sets its services, prices, booking limits and automatic texts, on your booking page as well.",
      "The owner and managers see your sales totals from today on, without tips, and work out your commission from them.",
      "Past appointments and sales, formulas, client notes, photos, documents, tips and expenses stay private.",
    ];
  }
  if (terms.employment_type === "booth_renter") {
    return [
      role,
      "The team sees when you’re busy, and nothing else in your book.",
      "Your clients, sales, services and prices are your own. The salon keeps nothing if you leave.",
      "The owner can keep track of your booth rent here. BlendIQ doesn’t charge you for it.",
    ];
  }
  return [role, "If you have clients and appointments of your own, they stay private."];
}

const proPrice = `${priceOf({ plan: "pro", every: "month" })} a month or ${priceOf({ plan: "pro", every: "year" })} a year`;

/** Who pays for the Pro that everyone on a team needs, for the person joining it. */
export function billingAgreement(
  { billing }: TeamTerms, { hasPlan, salonIsPaying }: { hasPlan: boolean; salonIsPaying: boolean },
) {
  if (billing === "organization") {
    return `The salon pays for your BlendIQ Pro while you’re on the team${salonIsPaying ? "" : ". It starts, and the team’s pages open, once the salon has set up billing"}. It ends when you leave. If you pay for a plan yourself, that one ends once the salon’s starts, and we refund the time you haven’t used.`;
  }
  return hasPlan
    ? "You pay for your own BlendIQ Pro, and the plan you have now covers it. It stays yours if you leave."
    : `You pay for your own BlendIQ Pro, ${proPrice}. The team’s pages open once you’ve started it, which you can do after you join. It stays yours if you leave.`;
}

/** What a member's place means for their records when they stop being on the team. */
export function leavingNote(row: { role: OrganizationRole } & StoredTerms & { keeps_clients?: boolean }) {
  if (row.keeps_clients) {
    return "The salon keeps the clients they saw here, with those visits, and their sales totals up to today. Their own book stays with them.";
  }
  if (row.role === "booth_renter" || row.employment_type === "booth_renter") {
    return "Their clients and appointments are their own, and the salon keeps none of them.";
  }
  return "Their own calendar and clients stay with them. If they shared their calendar, the salon keeps their sales totals up to today.";
}
