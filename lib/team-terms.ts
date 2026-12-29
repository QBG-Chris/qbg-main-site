import { roleLabel, type OrganizationRole } from "@/lib/organization-roles";
import { formatCents, isPaidPlan, PLANS, type PaidPlan } from "@/lib/plan";
import { formText } from "@/lib/utils";

/**
 * The four things a salon chooses for each person on its team. The shared database checks and applies
 * them, in BlendIQ's `member_terms` migration. The app has the same choices and words in
 * lib/src/features/team/member_terms.dart, so change them together: accepting an invitation is
 * agreeing to what they say.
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
  membership: PaidPlan;
  billing: BillingChoice;
};

/** The terms as the database adds them to a member or an invitation. All are empty for one from before them. */
export type StoredTerms = {
  employment_type?: EmploymentType | null;
  membership?: PaidPlan | null;
  billing?: BillingChoice | null;
};

export const STANDARD_TERMS: TeamTerms = {
  role: "stylist", employment_type: "commission", membership: "plus", billing: "organization",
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
export function termsOf({ role, employment_type, membership, billing }: { role: string } & StoredTerms): TeamTerms | null {
  // A stylist who rents a booth is stored with a role of their own.
  const shown = oneOf(TERM_ROLES, role === "booth_renter" ? "stylist" : role);
  return shown && employment_type && membership && billing ? { role: shown, employment_type, membership, billing } : null;
}

/** Commission is always the salon's to pay for, whatever was chosen before it. */
export const withRules = (terms: TeamTerms): TeamTerms =>
  terms.employment_type === "commission" ? { ...terms, billing: "organization" } : terms;

/** The terms someone chose in a form, or null when one of them is missing. The database checks them again. */
export function termsFrom(form: FormData): TeamTerms | null {
  const role = oneOf(TERM_ROLES, formText(form, "role"));
  const employment_type = oneOf(EMPLOYMENT_TYPES, formText(form, "employment_type"));
  const membership = formText(form, "membership");
  // The choice is locked for commission, and browsers leave a locked field out.
  const billing = employment_type === "commission" ? "organization" : oneOf(BILLING_CHOICES, formText(form, "billing"));
  return role && employment_type && billing && isPaidPlan(membership) ? { role, employment_type, membership, billing } : null;
}

/** For the database functions that save them. */
export const termArguments = ({ role, employment_type, membership, billing }: TeamTerms) => ({
  p_role: role, p_employment_type: employment_type, p_membership: membership, p_billing: billing,
});

/** What the salon pays a month for these terms. */
export const termsCents = ({ membership, billing }: TeamTerms) =>
  billing === "organization" ? PLANS[membership].month.cents : 0;

/**
 * What the salon pays a month for someone, or will once its billing is on. Someone from before there
 * were terms only counts once it pays, and then has Pro.
 */
export function memberCents({ membership, billing }: StoredTerms, isPaying: boolean) {
  if (billing === "individual") return 0;
  if (billing === "organization") return PLANS[membership ?? "pro"].month.cents;
  return isPaying ? PLANS.pro.month.cents : 0;
}

/** Whether the salon sees their calendar and sales, and their clients are its own as well. */
export const sharesBook = ({ role, employment_type }: TeamTerms) => employment_type === "commission" && role !== "front_desk";

/** "Stylist · Commission", or only the role without terms. */
export function placeLabel(row: { role: string } & StoredTerms) {
  const terms = termsOf(row);
  return terms ? `${roleLabel(terms.role)} · ${EMPLOYMENT[terms.employment_type].label}` : roleLabel(row.role);
}

/** "Plus, paid by the salon", or null for someone without a membership. */
export function membershipLabel({ membership, billing }: StoredTerms, isViewer = false) {
  if (!membership || !billing) return null;
  return `${PLANS[membership].name}, ${billing === "organization" ? "paid by the salon" : isViewer ? "you pay for it" : "pays for it themselves"}`;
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

/** Who pays for the plan that comes with these terms, for the person taking it on. */
export function billingAgreement(
  { membership, billing }: TeamTerms, { hasPlan, salonIsPaying }: { hasPlan: boolean; salonIsPaying: boolean },
) {
  const plan = `BlendIQ ${PLANS[membership].name}`;
  if (billing === "organization") {
    return `The salon pays for your ${plan} while you’re on the team${salonIsPaying ? "" : ", starting once it has set up billing"}. It ends when you leave. A plan you pay for yourself won’t renew if the salon’s covers it.`;
  }
  return hasPlan
    ? `You pay for your own ${plan}, and the plan you have now covers it. It stays yours if you leave.`
    : `You pay for your own ${plan}, ${formatCents(PLANS[membership].month.cents)} a month. You can start it after you join, and it stays yours if you leave.`;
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
