import { roleLabel, type OrganizationRole } from "@/lib/organization-roles";
import { FREE_ACCOUNTS, priceOf } from "@/lib/plan";
import { formText } from "@/lib/utils";

/**
 * What a salon chooses for each person on its team. The shared database checks and applies it, in
 * BlendIQ's `member_terms` and `teams_plan` migrations. The app has the same choices and words in
 * lib/src/features/team/member_terms.dart, so change them together: accepting an invitation is
 * agreeing to what they say.
 *
 * Someone who takes clients is "bookable". They need Pro, from a seat the salon pays for or from a
 * plan of their own. Anyone else has a free account.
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
  /** Only a choice for managers. Everyone else's role says it. */
  takes_clients: boolean;
};

/** The terms as the database adds them to a member or an invitation. Both are empty for one from before them. */
export type StoredTerms = {
  employment_type?: EmploymentType | null;
  billing?: BillingChoice | null;
  takes_clients?: boolean | null;
};

export const STANDARD_TERMS: TeamTerms = {
  role: "stylist", employment_type: "commission", billing: "organization", takes_clients: true,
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
  front_desk: "For the front desk. Books, moves and cancels appointments for the stylists. Doesn’t see sales.",
  admin: "Runs the team, its settings and everyone’s calendar, and sees the salon’s clients and sales.",
};

export const TAKES_CLIENTS = ["yes", "no"] as const;
export const TAKES_CLIENTS_CHOICES: Record<(typeof TAKES_CLIENTS)[number], { label: string; summary: string }> = {
  yes: { label: "Yes, they’re bookable", summary: "They have a calendar of their own here, and everything in Pro." },
  no: { label: "No, they only manage", summary: "Nobody can book them, and any clients of their own stay private." },
};

/** Whether someone with this role takes clients. A manager does unless the salon says otherwise. */
export const isBookable = (role: string, takesClients?: boolean | null) =>
  role === "admin" ? takesClients ?? true : role === "owner" || role === "stylist" || role === "booth_renter";

export const BILLING_LABELS: Record<BillingChoice, string> = { organization: "The salon", individual: "They do" };

const oneOf = <T extends string>(options: readonly T[], value: unknown) => options.find((option) => option === value);

/** The terms of a member or an invitation, or null for one that only has a role. */
export function termsOf({ role, employment_type, billing, takes_clients }: { role: string } & StoredTerms): TeamTerms | null {
  // A stylist who rents a booth is stored with a role of their own.
  const shown = oneOf(TERM_ROLES, role === "booth_renter" ? "stylist" : role);
  return shown && employment_type && billing
    ? { role: shown, employment_type, billing, takes_clients: isBookable(shown, takes_clients) } : null;
}

/**
 * Commission is always the salon's to pay for, whatever was chosen before it. So is an account that
 * doesn't take clients, which is free.
 */
export function withRules(terms: TeamTerms): TeamTerms {
  const takes_clients = isBookable(terms.role, terms.takes_clients);
  const salonPays = terms.employment_type === "commission" || !takes_clients;
  return { ...terms, takes_clients, billing: salonPays ? "organization" : terms.billing };
}

/** The terms someone chose in a form, or null when one of them is missing. The database checks them again. */
export function termsFrom(form: FormData): TeamTerms | null {
  const role = oneOf(TERM_ROLES, formText(form, "role"));
  const employment_type = oneOf(EMPLOYMENT_TYPES, formText(form, "employment_type"));
  if (!role || !employment_type) return null;
  const takes_clients = isBookable(role, formText(form, "takes_clients") !== "no");
  // There's no choice for commission and free accounts, and browsers leave a locked field out.
  const billing = employment_type === "commission" || !takes_clients ? "organization" : oneOf(BILLING_CHOICES, formText(form, "billing"));
  return billing ? { role, employment_type, billing, takes_clients } : null;
}

/** The same terms as the fields of a form, for `termsFrom` to read. */
export const termFields = ({ takes_clients, ...terms }: TeamTerms): [name: string, value: string][] =>
  [...Object.entries(terms), ["takes_clients", takes_clients ? "yes" : "no"]];

/** The database still asks which plan someone has while they're on a team. It's always this one. */
export const TEAM_MEMBERSHIP = "pro";

/** For the database functions that save them. */
export const termArguments = ({ role, employment_type, billing, takes_clients }: TeamTerms) => ({
  p_role: role, p_employment_type: employment_type, p_membership: TEAM_MEMBERSHIP, p_billing: billing, p_takes_clients: takes_clients,
});

type Placed = { role: string } & StoredTerms;

/** Whether someone uses one of the salon's seats. The owner always does. */
export const hasSeat = ({ role, billing, takes_clients }: Placed) =>
  role === "owner" || (isBookable(role, takes_clients) && billing !== "individual");

/** Whether someone's account is one of the free ones. */
export const isFree = ({ role, takes_clients }: Placed) => !isBookable(role, takes_clients);

/** Whether the salon sees their calendar and sales, and their clients are its own as well. */
export const sharesBook = ({ role, employment_type, takes_clients }: TeamTerms) =>
  employment_type === "commission" && isBookable(role, takes_clients);

/**
 * "Stylist · Commission", or only the role without terms, and for someone who doesn't take clients:
 * how they work for the salon only matters for those who do.
 */
export function placeLabel(row: { role: string } & StoredTerms) {
  const terms = termsOf(row);
  return terms?.takes_clients ? `${roleLabel(terms.role)} · ${EMPLOYMENT[terms.employment_type].label}` : roleLabel(row.role);
}

/** "Teams seat", "Free account" or "Pro of their own". */
export function membershipLabel(person: Placed, isViewer = false) {
  if (person.role === "owner") return "Included in Teams";
  if (isFree(person)) return "Free account";
  if (hasSeat(person)) return isViewer ? "Teams seat, paid by the salon" : "Teams seat";
  return isViewer ? "Your own Pro" : "Pro of their own";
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
      "The salon sets its services, prices, booking limits, time zone and automatic texts, on your booking page as well.",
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
  return [role, "Nobody can book you here. If you have clients and appointments of your own, they stay private."];
}

const proPrice = `${priceOf({ plan: "pro", every: "month" })} a month or ${priceOf({ plan: "pro", every: "year" })} a year`;

/** What BlendIQ costs the person joining, and who pays for it. */
export function billingAgreement(terms: TeamTerms, { hasPlan }: { hasPlan: boolean }) {
  if (!terms.takes_clients) {
    return `Your account is free, and opens the team’s pages. For clients of your own you’re on BlendIQ Free, unless you ${hasPlan ? "keep the plan you have" : "choose a plan"}.`;
  }
  if (terms.billing === "organization") {
    return "The salon pays for your seat, with everything in BlendIQ Pro, while you’re on the team. It ends when you leave. If you pay for a plan yourself, that one ends now, and we refund the time you haven’t used.";
  }
  return hasPlan
    ? "You pay for your own BlendIQ Pro, and the plan you have now covers it. It stays yours if you leave."
    : `You pay for your own BlendIQ Pro, ${proPrice}. The team’s pages open once you’ve started it, which you can do after you join. It stays yours if you leave.`;
}

/** Why someone can't have a free account, or null while there's room. `others` is how many there are without them. */
export const freeAccountsFull = (others: number, adding = 1) =>
  others + adding > FREE_ACCOUNTS
    ? `A team can have up to ${FREE_ACCOUNTS} free accounts, and ${others === 0 ? "this would be more" : `${others} ${others === 1 ? "is" : "are"} taken`}. Remove one, or withdraw an invitation, first.`
    : null;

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
