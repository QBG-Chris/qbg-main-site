import "server-only";
import Stripe from "stripe";
import { sendEmailsSoon } from "@/lib/account-emails";
import { getCurrentUser } from "@/lib/auth";
import { getBillingAccount, type GivenPlan, type PaidBy } from "@/lib/billing";
import { emailHtml } from "@/lib/email-design";
import { safeName, sendEmail } from "@/lib/mail";
import { organizationPath, requireOrganizationManager } from "@/lib/organizations";
import { graceEnd, lessPercent, optionForLookupKey, planMoves, type BillingPeriod, type PlanOption } from "@/lib/plan";
import { planPrice } from "@/lib/plan-prices";
import { moveAtPeriodEnd } from "@/lib/plan-schedule";
import { rentCustomer } from "@/lib/salon/rent";
import { billedDiscount, NEXT_PERIOD, periodOf, salonPlanState, settleSalonPlan } from "@/lib/salon-plans";
import { SITE_URL } from "@/lib/seo";

/** Someone's own BlendIQ plan, their booth rent and the plan of a team they manage bill separate Stripe customers. */
export type BillingScope = "blendiq" | "rent" | `team-${string}`;

/** The organization that a team's billing belongs to, or null for someone's own billing. */
export const teamOf = (scope: BillingScope) => (scope.startsWith("team-") ? scope.slice("team-".length) : null);

export function billingPath(scope: BillingScope) {
  const team = teamOf(scope);
  if (team) return `${organizationPath(team)}/billing`;
  return scope === "rent" ? "/account/salon/billing" : "/account/billing";
}

export type BillingProfile = {
  name: string;
  email: string;
  phone: string;
  address: { line1: string; line2: string; city: string; state: string; postal_code: string; country: string };
};

export type BillingOverview = {
  scope: BillingScope;
  subscription: {
    status: string;
    cents: number | null;
    /** Who a team's plan covers and what that takes off its price. Null for anything else. */
    team: { people: number; every: BillingPeriod; percent: number } | null;
    schedule: string | null;
    /** Unix seconds. The last day of service when `ending`, otherwise the next renewal. */
    until: number | null;
    ending: boolean;
    canCancel: boolean;
    /** Why there's no way to cancel: only the salon's owner stops its plan. */
    ownerCancels: boolean;
    /** Until when a plan stays on although its payment failed, as an ISO date. Null for anything else. */
    graceEndsAt: string | null;
    /** Rent the renter hands to the salon. Nothing is charged automatically. */
    cash: boolean;
    /** Everything still unpaid was due in cash, so no card was declined. */
    owesCash: boolean;
  } | null;
  /** Their BlendIQ plan, or their team's, and what it can change to. Null for rent, and once the plan has ended. */
  plan: PlanChanges | null;
  /** The salon that pays for the person now, when this is their own plan. */
  paidBy: PaidBy | null;
  /** A plan of their own that they don't pay for, from before or after they had a card here. */
  given: GivenPlan | null;
  paymentMethod: { label: string; expires: string | null } | null;
  profile: BillingProfile;
  /** `due` is what is still payable, or 0. */
  invoices: { id: string; date: number; cents: number; due: number; status: string; hasPdf: boolean }[];
};

export type PlanChanges = {
  /** Null for a price that isn't one of today's plans. */
  current: PlanOption | null;
  /** Moves that start and are charged now: `cents`, worked out at `at` in Unix seconds. */
  now: (PlanOption & { cents: number; at: number })[];
  /** Moves that wait for the period already paid for to end. */
  later: PlanOption[];
  scheduled: (PlanOption & { on: number }) | null;
  /** A move that starts once its invoice, which is still open, has been paid. */
  awaitsPayment: boolean;
};

export const CANCEL_REASONS = {
  too_expensive: "It’s too expensive",
  switched_service: "I’m switching to another service",
  unused: "I don’t use it enough",
  other: "Another reason",
} as const satisfies Partial<Record<Stripe.SubscriptionUpdateParams.CancellationDetails.Feedback, string>>;

type Billing = {
  stripe: Stripe;
  customer: string;
  paidBy?: PaidBy | null;
  given?: GivenPlan | null;
  graceEndsAt?: string | null;
  /** Set for a team's billing. */
  team?: { name: string; isOwner: boolean; user: { id: string; email?: string } };
  subscription: () => Promise<Stripe.Subscription | null | undefined>;
};

/**
 * The signed-in person's own Stripe customer. Every function below starts here,
 * so a request can only name an invoice or setup, never whose billing it is.
 */
async function myBilling(scope: BillingScope): Promise<Billing | null> {
  if (scope === "rent") {
    const user = await getCurrentUser();
    return user && rentCustomer(user.id);
  }
  const team = teamOf(scope);
  if (!team && scope !== "blendiq") return null;

  let customer: string | null | undefined;
  let subscriptionId: string | null | undefined;
  let paidBy: PaidBy | null = null;
  let given: GivenPlan | null = null;
  let graceEndsAt: string | null = null;
  let managed: Billing["team"];
  if (team) {
    // Responds 404 to everyone but the team's owner and managers.
    const { user, membership } = await requireOrganizationManager(team);
    managed = { name: membership.organizationName, isOwner: membership.role === "owner", user };
    const plan = (await salonPlanState(team))?.plan;
    customer = plan?.stripe_customer_id;
    subscriptionId = plan?.stripe_subscription_id;
    graceEndsAt = graceEnd(plan?.past_due_since)?.toISOString() ?? null;
  } else {
    const account = await getBillingAccount();
    customer = account?.customerId;
    subscriptionId = account?.subscriptionId;
    paidBy = account?.paidBy ?? null;
    given = account?.given ?? null;
    graceEndsAt = account?.graceEndsAt ?? null;
  }
  if (!customer) return null;
  if (!process.env.STRIPE_SECRET_KEY) throw new Error("Billing is not configured.");
  const stripe = new Stripe(process.env.STRIPE_SECRET_KEY);
  return {
    stripe,
    customer,
    paidBy,
    given,
    graceEndsAt,
    team: managed,
    subscription: async () => (subscriptionId
      ? stripe.subscriptions.retrieve(subscriptionId, { expand: ["schedule.phases.items.price", "discounts"] })
      : null),
  };
}

async function requireBilling(scope: BillingScope) {
  const billing = await myBilling(scope);
  if (!billing) throw new Error("No billing account.");
  return billing;
}

const idOf = (value: string | { id: string } | null | undefined) =>
  typeof value === "string" ? value : value?.id;

const paysInCash = (item: { collection_method: string | null }) => item.collection_method === "send_invoice";

const isLive = (subscription: Stripe.Subscription | null | undefined): subscription is Stripe.Subscription =>
  Boolean(subscription && !["canceled", "incomplete_expired"].includes(subscription.status));

/** The method Stripe charges next, following its own order of precedence. */
function savedMethod(subscription: Stripe.Subscription | null | undefined, customer: Stripe.Customer) {
  const forSubscription = idOf(subscription?.default_payment_method);
  const forCustomer = idOf(customer.invoice_settings.default_payment_method);
  return isLive(subscription) ? (forSubscription ?? forCustomer) : (forCustomer ?? forSubscription);
}

const titled = (text: string) => text.charAt(0).toUpperCase() + text.slice(1).replace(/_/g, " ");

function describeMethod(method: Stripe.PaymentMethod) {
  if (method.card) {
    const { display_brand, brand, last4, exp_month, exp_year } = method.card;
    return {
      label: `${titled(display_brand ?? brand)} ending in ${last4}`,
      expires: `${String(exp_month).padStart(2, "0")}/${String(exp_year).slice(-2)}`,
    };
  }
  if (method.us_bank_account) {
    const { bank_name, last4 } = method.us_bank_account;
    return { label: `${bank_name ?? "Bank account"} ending in ${last4}`, expires: null };
  }
  return { label: titled(method.type), expires: null };
}

const isEnding = (subscription: Stripe.Subscription) =>
  subscription.cancel_at_period_end || Boolean(subscription.cancel_at);

const planOf = (subscription: Stripe.Subscription) =>
  optionForLookupKey(subscription.items.data[0]?.price.lookup_key);

/** What a schedule changes the plan to next. Only this file schedules anything on a BlendIQ plan. */
function scheduledPlan({ schedule }: Stripe.Subscription): PlanChanges["scheduled"] {
  if (!schedule || typeof schedule === "string") return null;
  const next = schedule.phases.find(({ start_date }) => start_date >= (schedule.current_phase?.end_date ?? Infinity));
  const price = next?.items[0]?.price;
  const option = price && typeof price === "object" && !price.deleted ? optionForLookupKey(price.lookup_key) : null;
  return next && option ? { ...option, on: next.start_date } : null;
}

/** Moves to another price now, and charges for it less what's left of the period already paid for. */
function moveNow(subscription: Stripe.Subscription, price: Stripe.Price) {
  const [item] = subscription.items.data;
  return {
    items: [{ id: item.id, price: price.id }],
    proration_behavior: "always_invoice" as const,
    // Going from months to years starts a whole year today. Stripe would otherwise keep the old
    // billing date, and the first year could be a short one.
    ...(price.recurring?.interval !== item.price.recurring?.interval && { billing_cycle_anchor: "now" as const }),
  };
}

/** What a plan can move to. Everyone on a team has Pro, so a team's only goes between months and years. */
function movesFrom(scope: BillingScope, current: PlanOption) {
  const { now, later } = planMoves(current);
  const fits = ({ plan }: PlanOption) => !teamOf(scope) || plan === current.plan;
  return { now: now.filter(fits), later: later.filter(fits) };
}

async function planChanges(scope: BillingScope, { stripe, customer }: Billing, subscription: Stripe.Subscription): Promise<PlanChanges> {
  const current = planOf(subscription);
  const scheduled = scheduledPlan(subscription);
  const awaitsPayment = Boolean(subscription.pending_update);
  const canChange = subscription.status === "active" && !isEnding(subscription) && !awaitsPayment && !scheduled;
  const moves = canChange && current ? movesFrom(scope, current) : { now: [], later: [] };
  const at = Math.floor(Date.now() / 1000);
  const now = await Promise.all(moves.now.map(async (option) => {
    try {
      const price = await planPrice(stripe, option);
      if (!price) return [];
      const preview = await stripe.invoices.createPreview({
        customer,
        subscription: subscription.id,
        subscription_details: { ...moveNow(subscription, price), proration_date: at },
      });
      return [{ ...option, cents: Math.max(0, preview.amount_due), at }];
    } catch (error) {
      // Nobody is asked to agree to a charge we can't tell them.
      console.error("Couldn’t work out the price of another plan.", error);
      return [];
    }
  }));
  return { current, now: now.flat(), later: moves.later, scheduled, awaitsPayment };
}

export async function getBillingOverview(scope: BillingScope): Promise<BillingOverview | null> {
  const billing = await myBilling(scope);
  if (!billing) return null;
  const { stripe, customer } = billing;
  const [profile, subscription, invoices] = await Promise.all([
    stripe.customers.retrieve(customer),
    billing.subscription(),
    stripe.invoices.list({ customer, limit: 24 }),
  ]);
  if (profile.deleted) return null;

  const method = savedMethod(subscription, profile);
  const paymentMethod = method ? describeMethod(await stripe.paymentMethods.retrieve(method)) : null;
  const item = subscription?.items.data[0];
  const recurring = item?.price.recurring;
  const live = isLive(subscription);
  const team = teamOf(scope) && subscription && item
    ? { people: item.quantity ?? 0, every: periodOf(subscription), percent: billedDiscount(subscription) }
    : null;
  const cents = item?.price.unit_amount != null
    ? lessPercent(item.price.unit_amount * (item.quantity ?? 1), team?.percent ?? 0)
    : null;
  const plan = scope !== "rent" && isLive(subscription) ? await planChanges(scope, billing, subscription) : null;
  const unpaid = invoices.data.filter(({ status }) => status === "open");
  return {
    scope,
    plan,
    paidBy: billing.paidBy ?? null,
    given: billing.given ?? null,
    subscription: subscription
      ? {
          status: subscription.status,
          cents,
          team,
          schedule: recurring
            ? recurring.interval_count === 1
              ? `every ${recurring.interval}`
              : `every ${recurring.interval_count} ${recurring.interval}s`
            : null,
          // Contracts end at midnight, so step back to show the last day instead of the next one.
          until: subscription.cancel_at ? subscription.cancel_at - 1 : item?.current_period_end ?? null,
          ending: isEnding(subscription),
          // Rent follows the signed contract, so only the salon can end it.
          canCancel: scope !== "rent" && live && billing.team?.isOwner !== false,
          ownerCancels: live && billing.team?.isOwner === false,
          graceEndsAt: ["past_due", "unpaid"].includes(subscription.status) ? billing.graceEndsAt ?? null : null,
          cash: scope === "rent" && live && paysInCash(subscription),
          owesCash: scope === "rent" && unpaid.length > 0 && unpaid.every(paysInCash),
        }
      : null,
    paymentMethod,
    profile: {
      name: profile.name ?? "",
      email: profile.email ?? "",
      phone: profile.phone ?? "",
      address: {
        line1: profile.address?.line1 ?? "",
        line2: profile.address?.line2 ?? "",
        city: profile.address?.city ?? "",
        state: profile.address?.state ?? "",
        postal_code: profile.address?.postal_code ?? "",
        country: profile.address?.country ?? "US",
      },
    },
    invoices: invoices.data.flatMap(({ id, status, total, amount_remaining, created, collection_method }) =>
      id && status && status !== "draft"
        ? [{
            id, date: created, cents: total, due: status === "open" ? amount_remaining : 0, status,
            // Stripe can print a link to its own payment page on an unpaid cash invoice.
            hasPdf: status !== "open" || !paysInCash({ collection_method }),
          }]
        : [],
    ),
  };
}

/** Collect a replacement payment method without leaving the site. */
export async function createCardSetup(scope: BillingScope) {
  const { stripe, customer } = await requireBilling(scope);
  const intent = await stripe.setupIntents.create({
    customer,
    usage: "off_session",
    // Rent subscriptions accept cards only, as they do at checkout.
    ...(scope === "rent"
      ? { payment_method_types: ["card"] }
      : { automatic_payment_methods: { enabled: true, allow_redirects: "never" as const } }),
  });
  if (!intent.client_secret) throw new Error("Payment method setup unavailable.");
  return intent.client_secret;
}

/**
 * Charge future invoices to the method a completed setup saved. A renter paying
 * cash moves to card payments only with `automatic`, when they agreed to it.
 */
export async function finishCardSetup(scope: BillingScope, setupIntentId: string, automatic = false) {
  const billing = await requireBilling(scope);
  const { stripe, customer } = billing;
  if (!/^seti_\w+$/.test(setupIntentId)) throw new Error("Invalid setup.");
  const intent = await stripe.setupIntents.retrieve(setupIntentId);
  const method = idOf(intent.payment_method);
  if (idOf(intent.customer) !== customer || intent.status !== "succeeded" || !method) {
    throw new Error("Payment method setup incomplete.");
  }
  const subscription = await billing.subscription();
  await stripe.customers.update(customer, { invoice_settings: { default_payment_method: method } });
  // Last, because the subscription's own method is the one renewals use.
  if (isLive(subscription)) {
    await stripe.subscriptions.update(subscription.id, {
      default_payment_method: method,
      ...(automatic && paysInCash(subscription) && { collection_method: "charge_automatically" }),
    });
  }
  const team = teamOf(scope);
  if (!team || !billing.team) return;
  if (!billing.team.isOwner) await tellOwnerAboutCard(team, billing.team, describeMethod(await stripe.paymentMethods.retrieve(method)).label);
  // Someone the last card was declined for can be paid for now. The card is saved either way.
  await settleSalonPlan(team, { retry: true }).catch((error) => console.error("Unable to settle after a new card.", error));
}

/** An owner hears when someone else changes what their salon is charged to. */
async function tellOwnerAboutCard(organizationId: string, { name, user }: NonNullable<Billing["team"]>, method: string) {
  try {
    const owner = (await salonPlanState(organizationId))?.owner?.email;
    if (!owner) return;
    const salon = safeName(name);
    const href = `${SITE_URL}${billingPath(`team-${organizationId}`)}`;
    const body = `${user.email ?? "A manager"} changed the payment method for ${salon}’s BlendIQ. It’s charged to the new one from now on.`;
    const note = "Managers can do this for the salon. If you didn’t expect it, check Billing and who your managers are.";
    await sendEmail({
      to: owner, subject: `${salon}’s payment method was changed`, text: `${body}\n${href}\n\n${note}`,
      html: emailHtml({
        art: "salon_plan", preview: body, heading: "A new way to pay", body,
        rows: [["Salon", salon], ["Paid with", method]], button: "Open Billing", href, note,
      }),
    });
  } catch (error) {
    // The change itself is made, and Billing shows it.
    console.error("Unable to tell an owner about a new payment method.", error);
  }
}

async function ownInvoice({ stripe, customer }: Billing, invoiceId: string, expand?: string[]) {
  if (!/^in_\w+$/.test(invoiceId)) throw new Error("Invalid invoice.");
  const invoice = await stripe.invoices.retrieve(invoiceId, { expand });
  if (idOf(invoice.customer) !== customer) throw new Error("Invoice not found.");
  return invoice;
}

/** What the browser needs to pay an open invoice, including any bank approval. */
export async function openInvoicePayment(scope: BillingScope, invoiceId: string) {
  const billing = await requireBilling(scope);
  const invoice = await ownInvoice(billing, invoiceId, ["confirmation_secret"]);
  const clientSecret = invoice.confirmation_secret?.client_secret;
  if (invoice.status !== "open" || !clientSecret) throw new Error("Invoice is not payable.");
  const [customer, subscription] = await Promise.all([
    billing.stripe.customers.retrieve(billing.customer),
    billing.subscription(),
  ]);
  const paymentMethod = customer.deleted ? null : savedMethod(subscription, customer);
  if (!paymentMethod) throw new Error("No saved payment method.");
  return { clientSecret, paymentMethod };
}

/** The invoice PDF, fetched here so the download comes from this site. */
export async function getInvoicePdf(scope: BillingScope, invoiceId: string) {
  const invoice = await ownInvoice(await requireBilling(scope), invoiceId);
  if (!invoice.invoice_pdf) throw new Error("Invoice PDF unavailable.");
  const pdf = await fetch(invoice.invoice_pdf, { cache: "no-store" });
  if (!pdf.ok || !pdf.body) throw new Error("Invoice PDF unavailable.");
  return { body: pdf.body, name: `${(invoice.number ?? invoice.id).replace(/[^\w-]/g, "")}.pdf` };
}

export async function updateBillingProfile(scope: BillingScope, profile: BillingProfile) {
  const { stripe, customer } = await requireBilling(scope);
  await stripe.customers.update(customer, profile);
}

/** Drop a move to another plan that hasn't happened yet. The plan they have carries on. */
async function clearSchedule(stripe: Stripe, { schedule }: Stripe.Subscription) {
  if (schedule) await stripe.subscriptionSchedules.release(idOf(schedule)!);
}

async function changeablePlan(scope: BillingScope = "blendiq") {
  // Rent follows the signed contract, so only the salon can end it.
  if (scope === "rent") throw new Error("Rent isn’t a plan.");
  const billing = await requireBilling(scope);
  const subscription = await billing.subscription();
  if (!isLive(subscription)) throw new Error("No active plan.");
  return { stripe: billing.stripe, subscription, paidBy: billing.paidBy, team: billing.team };
}

/**
 * Move to another plan, or pay for it by the month or year instead. `planMoves` decides which moves
 * are charged and start now, and which wait for the end of the period already paid for. Returns
 * "unpaid" when the charge didn't go through: the move then waits for its invoice to be paid, and
 * Stripe drops it after a day.
 */
export async function changePlan(
  to: PlanOption, quotedAt: number | null, scope: BillingScope = "blendiq",
): Promise<"changed" | "scheduled" | "unpaid"> {
  const { stripe, subscription } = await changeablePlan(scope);
  const team = teamOf(scope);
  const from = planOf(subscription);
  if (subscription.status !== "active" || isEnding(subscription) || subscription.pending_update || !from)
    throw new Error("This plan can’t change right now.");
  const moves = movesFrom(scope, from);
  const includesIt = (options: PlanOption[]) => options.some(({ plan, every }) => plan === to.plan && every === to.every);
  const startsNow = includesIt(moves.now);
  if (!startsNow && !includesIt(moves.later)) throw new Error("This plan can’t change that way.");
  const price = await planPrice(stripe, to);
  if (!price) throw new Error("This plan is unavailable.");

  if (startsNow) {
    const now = Math.floor(Date.now() / 1000);
    // The amount they agreed to, unless the page has been open for a while.
    const at = quotedAt && quotedAt <= now && quotedAt > now - 60 * 60 ? quotedAt : now;
    const updated = await stripe.subscriptions.update(subscription.id, {
      ...moveNow(subscription, price),
      proration_date: at,
      payment_behavior: "pending_if_incomplete",
      ...(team && { metadata: { [NEXT_PERIOD]: "" } }),
    });
    if (team) await settleSalonPlan(team);
    return updated.pending_update ? "unpaid" : "changed";
  }

  if (team) {
    // Settling schedules it, with the seats and the discount the team has by then.
    await stripe.subscriptions.update(subscription.id, { metadata: { [NEXT_PERIOD]: to.every } });
    await settleSalonPlan(team);
    return "scheduled";
  }
  await clearSchedule(stripe, subscription);
  await moveAtPeriodEnd(stripe, subscription.id, { price: price.id, every: to.every });
  return "scheduled";
}

/** Stay on the plan they have instead of moving down. */
export async function keepPlan(scope: BillingScope = "blendiq") {
  const { stripe, subscription } = await changeablePlan(scope);
  // First, so that nothing schedules it again in between.
  if (teamOf(scope)) await stripe.subscriptions.update(subscription.id, { metadata: { [NEXT_PERIOD]: "" } });
  await clearSchedule(stripe, subscription);
}

/** End a BlendIQ plan after the period already paid for, or keep it going. */
export async function setPlanCancellation(scope: BillingScope, cancel: boolean, reason: string | null) {
  const { stripe, subscription, paidBy, team: managed } = await changeablePlan(scope);
  // It ends Pro for the whole team, so it takes the owner either way.
  if (managed && !managed.isOwner) throw new Error("Only the owner can stop a team’s plan.");
  // Nobody pays twice. Once the salon has chosen to stop, they can keep their own.
  if (!cancel && paidBy && !paidBy.endsAt) throw new Error("Their salon pays for them.");
  // Stripe doesn't end a plan that has a change scheduled.
  const team = teamOf(scope);
  if (team && subscription.metadata[NEXT_PERIOD]) await keepPlan(scope);
  else await clearSchedule(stripe, subscription);
  const feedback = (Object.keys(CANCEL_REASONS) as (keyof typeof CANCEL_REASONS)[]).find((key) => key === reason);
  await stripe.subscriptions.update(
    subscription.id,
    cancel
      ? { cancel_at_period_end: true, ...(feedback && { cancellation_details: { feedback } }) }
      : // Stripe records a scheduled end in one of two ways, and each is cleared differently.
        subscription.cancel_at_period_end
        ? { cancel_at_period_end: false }
        : { cancel_at: "" },
  );
  if (team) {
    await settleSalonPlan(team);
    // Everyone it covers hears until when.
    sendEmailsSoon();
  }
}
