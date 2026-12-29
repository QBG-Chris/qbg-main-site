/** How often someone pays, shortest first. */
export const BILLING_PERIODS = ["month", "year"] as const;
export type BillingPeriod = (typeof BILLING_PERIODS)[number];

/**
 * The BlendIQ plans people pay for, lowest first. Each needs USD prices in Stripe with these lookup
 * keys and amounts, on a product of its own. A year without an amount isn't sold (`offersYearly`).
 * The app's plan screen has the same monthly prices and features, in
 * lib/src/widgets/subscription_gate.dart. /blend-iq/compare-plans lists every feature, from
 * plan-comparison.ts.
 */
export const PLANS = {
  plus: {
    name: "Plus",
    month: { lookupKey: "plus-monthly", cents: 899 },
    year: { lookupKey: "plus-yearly", cents: null as number | null },
    features: [
      "Everything in Free",
      "10,000 client photos",
      "Share your book with up to 5 stylists",
      "Waitlist",
      "Backbar Butler",
      "Document uploads",
      "Receipt storage",
      "All six booking page looks",
      "30 portfolio photos on your booking page",
    ],
  },
  pro: {
    name: "Pro",
    month: { lookupKey: "pro-monthly", cents: 1899 },
    year: { lookupKey: "pro-yearly", cents: null as number | null },
    features: [
      "Everything in Plus",
      "Unlimited client photos",
      "Share your book with anyone you like",
      "Teams and Team Calendar",
      "Salon-paid memberships",
      "Unlimited appointment texts and reminders",
      "Automatic waitlist texts",
      "Booking page without “Powered by BlendIQ”",
    ],
  },
} as const;

/** The salon that pays for someone's plan. `endsAt` is set once it has chosen to stop. */
export type PaidBy = { name: string; endsAt: string | null; plan?: PaidPlan };

/** Whether a salon already gives someone as much as `plan`. A salon that pays for Plus leaves room for a Pro of their own. */
export const salonCovers = (paidBy: PaidBy | null | undefined, plan: PaidPlan) =>
  Boolean(paidBy && !paidBy.endsAt && ((paidBy.plan ?? "pro") === "pro" || plan === "plus"));

/**
 * A paid plan someone has that wasn't bought here, such as a gifted or beta one. Stripe knows nothing
 * about it, so there's no bill to manage. `endsAt` is when they go back to Free, or null for never.
 */
export type GivenPlan = { plan: PaidPlan; endsAt: string | null };

/** Whether a given plan leaves someone nothing to buy. One that ends can be replaced before it does. */
export const givenCovers = (given: GivenPlan | null | undefined, plan: PaidPlan) =>
  Boolean(given && !given.endsAt && (given.plan === "pro" || plan === "plus"));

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

/** Paying by the year is offered once every plan has a price for it. */
export const offersYearly = () => PAID_PLANS.every((plan) => PLANS[plan].year.cents !== null);

const isOffered = ({ every }: PlanOption) => every === "month" || offersYearly();

/**
 * What someone can move to. When nothing about a move goes down, it starts now and is charged now.
 * When nothing goes up, it waits for the period they've paid for to end. A move that does both, like
 * Pro by the month to Plus by the year, takes two steps. The smallest changes come first.
 */
export function planMoves(from: PlanOption): { now: PlanOption[]; later: PlanOption[] } {
  const steps = ({ plan, every }: PlanOption) => [
    PAID_PLANS.indexOf(plan) - PAID_PLANS.indexOf(from.plan),
    BILLING_PERIODS.indexOf(every) - BILLING_PERIODS.indexOf(from.every),
  ];
  const size = (option: PlanOption) => steps(option).filter((step) => step !== 0).length;
  const others = OPTIONS.filter((option) => isOffered(option) && size(option) > 0).sort((a, b) => size(a) - size(b));
  return {
    now: others.filter((option) => steps(option).every((step) => step >= 0)),
    later: others.filter((option) => steps(option).every((step) => step <= 0)),
  };
}

/** The page that sells a plan. The BlendIQ app opens it without `every`. */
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

/** How many people a salon pays for, by plan. It pays by the month. */
export type Seats = Record<PaidPlan, number>;

export const hasSeats = (seats: Seats) => PAID_PLANS.some((plan) => seats[plan] > 0);

export const seatCents = (seats: Seats) =>
  PAID_PLANS.reduce((cents, plan) => cents + PLANS[plan].month.cents * seats[plan], 0);

export const formatCents = (cents: number) => dollars.format(cents / 100);

/** "2 Plus at $8.99 and 1 Pro at $18.99", or an empty string for nobody. */
export const describeSeats = (seats: Seats) =>
  new Intl.ListFormat("en-US").format(PAID_PLANS.filter((plan) => seats[plan] > 0)
    .map((plan) => `${seats[plan]} ${PLANS[plan].name} at ${monthlyPrice(plan)}`));
