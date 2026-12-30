/** How often someone pays, shortest first. */
export const BILLING_PERIODS = ["month", "year"] as const;
export type BillingPeriod = (typeof BILLING_PERIODS)[number];

/**
 * The BlendIQ plans that are paid for, lowest first. Each needs USD prices in Stripe with these lookup
 * keys and amounts, on a product of its own. A year without an amount isn't sold (`offersYearly`).
 * The app's plan screen has the same prices and features, in lib/src/widgets/subscription_gate.dart.
 * /blend-iq/compare-plans lists every feature, from plan-comparison.ts.
 *
 * Someone buys Pro for themselves. Teams is bought for a salon, under its Billing.
 */
export const PLANS = {
  pro: {
    name: "Pro",
    month: { lookupKey: "pro-monthly", cents: 1899 },
    year: { lookupKey: "pro-yearly", cents: 18999 as number | null },
    features: [
      "Everything in Free",
      "Unlimited client photos",
      "Unlimited appointment texts and reminders",
      "Waitlist, with automatic texts",
      "Backbar Butler",
      "Analytics for your clients, services and schedule",
      "Punch cards that reward your regulars",
      "Document uploads and receipt storage",
      "Share your book with anyone you like",
      "All six booking page looks",
      "30 portfolio photos on your booking page",
      "Booking page without “Powered by BlendIQ”",
    ],
  },
  teams: {
    name: "Teams",
    month: { lookupKey: "teams-monthly", cents: 3999 },
    year: { lookupKey: "teams-yearly", cents: 39999 as number | null },
    features: [
      "Everything in Pro, for you and 1 bookable team member",
      "Add more bookable team members as you grow",
      "3 free accounts for front desk and managers who don’t take clients",
      "Team Calendar",
      "Salon services, clients, stock and texts",
      "Team sales and commission",
      "Booth renters, with their own private books",
    ],
  },
} as const;

/**
 * A seat for each bookable team member beyond the ones Teams includes, which are the owner and one
 * more. "Bookable" is someone who takes clients. The database and the app have the same numbers, in
 * BlendIQ's `teams_plan` migration and lib/src/features/team/team_price.dart.
 */
export const TEAM_SEAT = {
  month: { lookupKey: "teams-seat-monthly", cents: 1199 },
  year: { lookupKey: "teams-seat-yearly", cents: 11999 as number | null },
} as const;
export const INCLUDED_SEATS = 2;
/** Front desk, and managers who don't take clients. The database refuses a fourth. */
export const FREE_ACCOUNTS = 3;

/**
 * How many of the places that come with Teams nobody has or was invited to. None while Teams is off,
 * and none that the plan doesn't count.
 */
export const openPlaces = (plan: { salon_pays: boolean; seats?: number; invited?: number; free_accounts?: number } | null) => ({
  seats: plan?.salon_pays && plan.seats !== undefined ? Math.max(INCLUDED_SEATS - plan.seats - (plan.invited ?? 0), 0) : 0,
  free: plan?.salon_pays && plan.free_accounts !== undefined ? Math.max(FREE_ACCOUNTS - plan.free_accounts, 0) : 0,
});

/** The salon whose Teams covers someone. `endsAt` is set once it has chosen to stop, or its gift ends. */
export type PaidBy = { name: string; endsAt: string | null };

/**
 * How long a plan stays on after a payment fails, while Stripe tries the card again. The database
 * decides by the same number, in plan_private.grace.
 */
export const GRACE_DAYS = 7;
export const graceEnd = (failedAt: string | null | undefined) =>
  failedAt ? new Date(Date.parse(failedAt) + GRACE_DAYS * 24 * 60 * 60 * 1000) : null;

/** Whether a salon leaves someone nothing to buy. Whoever it covers has everything in Pro. */
export const salonCovers = (paidBy: PaidBy | null | undefined) => Boolean(paidBy && !paidBy.endsAt);

/**
 * A paid plan someone has that wasn't bought here, such as a gifted or beta one. Stripe knows nothing
 * about it, so there's no bill to manage. `endsAt` is when they go back to Free, or null for never.
 */
export type GivenPlan = { plan: PaidPlan; endsAt: string | null };

/** Whether a given plan leaves someone nothing to buy. One that ends can be replaced before it does. */
export const givenCovers = (given: GivenPlan | null | undefined) => Boolean(given && !given.endsAt);

/** "You have BlendIQ Pro until January 1, 2027, at no cost." */
export const describeGiven = ({ plan, endsAt }: GivenPlan) =>
  `You have BlendIQ ${PLANS[plan].name}${endsAt ? ` until ${givenDay.format(new Date(endsAt))},` : ""} at no cost.`;
const givenDay = new Intl.DateTimeFormat("en-US", { dateStyle: "long", timeZone: "America/Chicago" });

export const FREE_FEATURES = [
  "Level Calculator and Formula Selector",
  "Client Vault with unlimited clients",
  "Client history and saved formulas",
  "Appointment Book",
  "Online Booking, with 6 portfolio photos",
  "Finance Tracker",
  "Docs and forms",
  "100 client photos",
] as const;

export type PaidPlan = keyof typeof PLANS;
export const PAID_PLANS = Object.keys(PLANS) as PaidPlan[];
/** A plan, and how often it's paid for. */
export type PlanOption = { plan: PaidPlan; every: BillingPeriod };

export const isPaidPlan = (value: unknown): value is PaidPlan =>
  typeof value === "string" && Object.hasOwn(PLANS, value);

export const isBillingPeriod = (value: unknown): value is BillingPeriod =>
  BILLING_PERIODS.some((period) => period === value);

const OPTIONS: PlanOption[] = PAID_PLANS.flatMap((plan) => BILLING_PERIODS.map((every) => ({ plan, every })));

/** What a Stripe price is for, or null for a price that isn't a BlendIQ plan. */
export const optionForLookupKey = (key: string | null | undefined): PlanOption | null =>
  OPTIONS.find(({ plan, every }) => PLANS[plan][every].lookupKey === key) ?? null;

/** The plan a Stripe price is for, however often it's paid. */
export const planForLookupKey = (key: string | null | undefined): PaidPlan | null =>
  optionForLookupKey(key)?.plan ?? null;

/** Paying by the year is offered once everything has a price for it. */
export const offersYearly = () => PAID_PLANS.every((plan) => PLANS[plan].year.cents !== null) && TEAM_SEAT.year.cents !== null;

/**
 * How else a plan can be paid for. A year starts now and is charged now. Going back to months waits
 * for the year that's paid for to end.
 */
export function planMoves({ plan, every }: PlanOption): { now: PlanOption[]; later: PlanOption[] } {
  return every === "year"
    ? { now: [], later: [{ plan, every: "month" }] }
    : { now: offersYearly() ? [{ plan, every: "year" }] : [], later: [] };
}

/** The page that sells a plan. For Teams, it leads to the salon that's for. The BlendIQ app opens it without `every`. */
export const checkoutPath = ({ plan, every }: PlanOption) =>
  `/blend-iq/go-pro?plan=${plan}${every === "year" ? "&every=year" : ""}`;

const dollars = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" });

export const monthlyPrice = (plan: PaidPlan) => dollars.format(PLANS[plan].month.cents / 100);

/** What a plan costs each time it's paid for. Only for a year that's offered. */
export const priceOf = ({ plan, every }: PlanOption) => dollars.format((PLANS[plan][every].cents ?? 0) / 100);

/** What a year costs less than twelve months do, or null when that's nothing. */
export function yearlySaving(plan: PaidPlan) {
  const { month, year } = PLANS[plan];
  const cents = year.cents === null || !offersYearly() ? 0 : month.cents * 12 - year.cents;
  return cents > 0 ? dollars.format(cents / 100) : null;
}

export const formatCents = (cents: number) => dollars.format(cents / 100);

/** How many seats a salon pays for on top of Teams, for this many bookable people with its owner. */
export const extraSeats = (people: number) => Math.max(people - INCLUDED_SEATS, 0);

/** What a salon pays each time for this many bookable people, with its owner. */
export const teamCents = (people: number, every: BillingPeriod) =>
  (PLANS.teams[every].cents ?? 0) + extraSeats(people) * (TEAM_SEAT[every].cents ?? 0);

/** What one more bookable person costs each time. */
export const seatPriceOf = (every: BillingPeriod) => formatCents(TEAM_SEAT[every].cents ?? 0);

/** "Teams at $39.99, and 2 extra seats at $11.99 each". */
export function describeTeam(people: number, every: BillingPeriod) {
  const extra = extraSeats(people);
  const teams = `Teams at ${priceOf({ plan: "teams", every })}`;
  if (!extra) return `${teams}, for the owner and 1 bookable team member`;
  return `${teams}, and ${extra === 1 ? `1 extra seat at ${seatPriceOf(every)}` : `${extra} extra seats at ${seatPriceOf(every)} each`}`;
}

export const countPeople = (people: number) => (people === 1 ? "1 person" : `${people} people`);

/** People a yearly salon's card was declined for, and what that means. */
export const describeUnpaid = (people: number, until: string | null | undefined) =>
  `The salon’s card couldn’t be charged for ${countPeople(people)} who joined. ${until && new Date(until) > new Date()
    ? `They have Pro until ${givenDay.format(new Date(until))}` : "Their Pro is off until it’s paid"}, and everyone else keeps it.`;
