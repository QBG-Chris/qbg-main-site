import "server-only";
import Stripe from "stripe";
import { sendEmailsSoon } from "@/lib/account-emails";
import { emailHtml } from "@/lib/email-design";
import { safeName, sendEmail } from "@/lib/mail";
import { describeRefund, endPlanNow } from "@/lib/personal-plan";
import { formatCents, graceEnd, teamDiscount, type BillingPeriod } from "@/lib/plan";
import { planPrice } from "@/lib/plan-prices";
import { moveAtPeriodEnd } from "@/lib/plan-schedule";
import { salonService } from "@/lib/salon/access";
import { SITE_URL } from "@/lib/seo";

/**
 * A salon that pays for its people's BlendIQ has one Stripe subscription, to Pro by the month or the
 * year, with a seat for each person it pays for and a coupon for its team discount. Whoever runs the
 * salon chooses who pays, person by person. Stripe metadata `qbg_team` names the salon. The database
 * gives each of them Pro while the subscription is active (BlendIQ's `member_terms` migration).
 *
 * People join and leave in the app, so nothing here trusts a count or an event it's handed.
 * `settleSalonPlan` reads the team and the subscription as they are now and makes them agree. It's
 * safe to run at any time, and any number of times.
 */

type SalonPlan = {
  stripe_customer_id: string;
  stripe_subscription_id: string | null;
  status: string | null;
  seats: number;
  billing_period: BillingPeriod;
  current_period_end: string | null;
  is_ending: boolean;
  is_settled: boolean;
  /** Since when its payment has been failing. The database keeps both of these. */
  past_due_since: string | null;
  /** Since when a salon that pays yearly has more people than its card could be charged for. */
  seats_short_since: string | null;
};

export type SalonPlanState = {
  name: string | null;
  owner: { user_id: string; email: string | null } | null;
  /** How many people the salon pays for. */
  people: number;
  plan: SalonPlan | null;
  /** What people pay for themselves that the salon's plan replaces. */
  own_plans: { subscription_id: string; email: string | null }[];
};

/** How often a salon's subscription is paid for. */
export const periodOf = (subscription: Stripe.Subscription): BillingPeriod =>
  subscription.items.data[0]?.price.recurring?.interval === "year" ? "year" : "month";

/**
 * Set to "month" on a yearly subscription that goes over to months when the year is up. Stripe's
 * schedule for that is made again each time the team changes, and this is what it's made from.
 */
export const NEXT_PERIOD = "qbg_next_period";

const COUPON = "blendiq-team-";
const couponOf = (discount: string | Stripe.Discount) => {
  const coupon = typeof discount === "string" ? null : discount.source.coupon;
  return coupon ? idOf(coupon) : null;
};

/** The team discount a subscription has now, as a percentage. It has to be read with its `discounts` expanded. */
export function billedDiscount({ discounts }: Stripe.Subscription) {
  const id = discounts.map(couponOf).find((coupon) => coupon?.startsWith(COUPON));
  return id ? Number(id.slice(COUPON.length)) : 0;
}

/** The coupon for a team discount. There's one for each percentage, made the first time a salon gets it. */
async function teamCoupon(stripe: Stripe, percent: number) {
  const id = `${COUPON}${percent}`;
  try {
    await stripe.coupons.create({ id, name: "Team discount", percent_off: percent, duration: "forever" });
  } catch (error) {
    if ((error as { code?: string }).code !== "resource_already_exists") throw error;
  }
  return { coupon: id };
}

const hasEnded = (status: string | null) => status === null || status === "canceled" || status === "incomplete_expired";
const isEnding = (subscription: Stripe.Subscription) =>
  subscription.cancel_at_period_end || Boolean(subscription.cancel_at);
const idOf = (value: string | { id: string }) => (typeof value === "string" ? value : value.id);

/** Whether the salon is being billed for its team, even if its last payment didn't go through. */
export const isBilled = (plan: SalonPlan | null | undefined): plan is SalonPlan =>
  Boolean(plan?.stripe_subscription_id && !hasEnded(plan.status));

function getStripe() {
  if (!process.env.STRIPE_SECRET_KEY) throw new Error("Billing is not configured.");
  return new Stripe(process.env.STRIPE_SECRET_KEY);
}

/** Null once the salon is closed. This doesn't check who is asking. */
export async function salonPlanState(organizationId: string): Promise<SalonPlanState | null> {
  const { data, error } = await salonService().rpc("salon_plan_state", { p_organization_id: organizationId });
  if (error) throw new Error("Unable to load a salon’s plan.", { cause: error });
  return data;
}

/** Ends someone's own plan, because their salon pays now, and tells them what they got back. */
async function endOwnPlan(stripe: Stripe, own: SalonPlanState["own_plans"][number], salon: string) {
  const ended = await endPlanNow(stripe, own.subscription_id);
  if (!ended || !own.email) return;

  const ownPlan = `BlendIQ ${ended.name}`;
  const news = `${salon} now pays for your BlendIQ Pro. ${ended.refunded === null
    ? `Your own ${ownPlan} won’t renew, so you won’t be charged for it again. We’ll be in touch about the time you haven’t used.`
    : `Your own ${ownPlan} has ended, so you won’t be charged for it again. ${describeRefund(ended.refunded)}`}`.trim();
  const note = "If you leave the team, or the salon stops paying, you can choose a plan of your own again.";
  try {
    await sendEmail({
      to: own.email,
      subject: `${salon} now pays for your BlendIQ`,
      text: `${news}\n${SITE_URL}/account/billing\n\n${note}`,
      html: emailHtml({
        art: "salon_plan",
        preview: "You won’t be charged for your own plan again.",
        heading: "Your salon pays for BlendIQ now",
        body: news,
        rows: [
          ["Now", `BlendIQ Pro, paid by ${salon}`],
          ["Your own", `${ownPlan}, ${ended.refunded === null ? "won’t renew" : "ended"}`],
          ...(ended.refunded ? [["Refund", formatCents(ended.refunded)] as const] : []),
        ],
        button: "See your billing", href: `${SITE_URL}/account/billing`, note,
      }),
    });
  } catch (error) {
    // Their billing page says the same.
    console.error("Unable to email someone whose salon now pays.", error);
  }
}

/**
 * Gives a subscription a seat for each person, and the discount that goes with that many. By the
 * month, the next bill makes up the difference, so nobody waits for a payment to join. A year is too
 * long for that, so it's charged or credited now. If that charge fails, Stripe leaves the plan as it
 * was until the invoice is paid, and the people who had Pro keep it. `mayCharge` is false once that
 * has gone on for a week, so that a card isn't declined every day.
 */
async function matchTeam(stripe: Stripe, subscription: Stripe.Subscription, people: number, mayCharge: boolean) {
  const [item] = subscription.items.data;
  const percent = teamDiscount(people);
  const every = periodOf(subscription);
  // Nothing more is charged on a year that's still owed.
  if (every === "year" && subscription.status !== "active") return subscription;
  if (every === "year" && people > (item.quantity ?? 0) && !mayCharge) return subscription;
  const change: Stripe.SubscriptionUpdateParams = {};
  if (item.quantity !== people) {
    change.items = [{ id: item.id, quantity: people }];
    change.proration_behavior = every === "year" ? "always_invoice" : "create_prorations";
  }
  if (billedDiscount(subscription) !== percent) {
    // Anything else that was taken off for this salon, by hand in Stripe, stays.
    const others = subscription.discounts.flatMap((discount) =>
      typeof discount === "string" || couponOf(discount)?.startsWith(COUPON) ? [] : [{ discount: discount.id }]);
    const discounts = [...others, ...(percent ? [await teamCoupon(stripe, percent)] : [])];
    change.discounts = discounts.length ? discounts : "";
  }
  const changes = Object.keys(change).length > 0;
  const goesMonthly = every === "year" && subscription.metadata[NEXT_PERIOD] === "month" && !isEnding(subscription);

  let latest: Stripe.Subscription = subscription;
  if (changes) {
    // A schedule would put back the seats it was made with.
    if (subscription.schedule) await stripe.subscriptionSchedules.release(idOf(subscription.schedule));
    const update = (more?: Stripe.SubscriptionUpdateParams) =>
      stripe.subscriptions.update(subscription.id, { ...change, ...more, expand: ["discounts"] });
    if (change.items && every === "year") {
      try {
        latest = await update({ payment_behavior: "pending_if_incomplete" });
      } catch (error) {
        // Stripe can only hold a change back for a card, and not for a bank account.
        if ((error as { type?: string }).type !== "StripeInvalidRequestError") throw error;
        latest = await update();
      }
    } else {
      latest = await update();
    }
  }
  if (goesMonthly && !latest.pending_update && (changes || !subscription.schedule)) {
    const price = await planPrice(stripe, { plan: "pro", every: "month" });
    if (!price) throw new Error("BlendIQ Pro is unavailable.");
    await moveAtPeriodEnd(stripe, subscription.id, {
      price: price.id, every: "month", quantity: people, discounts: percent ? [await teamCoupon(stripe, percent)] : [],
    });
  }
  return latest;
}

/**
 * Makes a salon's bill match its team, and saves what Stripe says about it. `subscriptionId` is set
 * for a subscription that was just paid for, or that there's news of. `retry` tries a card again that
 * has been declined for a week, because someone asked to or it's another card.
 */
export async function settleSalonPlan(
  organizationId: string, { subscriptionId, retry = false }: { subscriptionId?: string; retry?: boolean } = {},
) {
  const state = await salonPlanState(organizationId);
  const id = subscriptionId ?? state?.plan?.stripe_subscription_id;
  if (!id) return;
  const stripe = getStripe();
  let subscription: Stripe.Subscription = await stripe.subscriptions.retrieve(id, { expand: ["discounts"] });
  if (subscription.metadata?.qbg_team !== organizationId) throw new Error("This plan belongs to another salon.");
  const ended = hasEnded(subscription.status);

  if (!state) {
    // Nobody is left to use it, or to stop it.
    if (!ended && !isEnding(subscription)) await stripe.subscriptions.cancel(id, { prorate: true });
    return;
  }
  // News of an earlier plan must never replace the one they have now.
  if (ended && isBilled(state.plan) && state.plan.stripe_subscription_id !== id) return;

  // A change that waits for its payment is left alone. It's paid or dropped within a day.
  let problem: unknown;
  if (["active", "past_due", "unpaid", "trialing"].includes(subscription.status) && !subscription.pending_update) {
    try {
      const shortUntil = graceEnd(state.plan?.seats_short_since);
      subscription = await matchTeam(stripe, subscription, state.people, retry || !shortUntil || shortUntil > new Date());
    } catch (error) {
      // Whether the salon has paid is saved either way. The seats don't match, so it's tried again.
      problem = error;
    }
  }

  const plans = salonService().from("salon_plans");
  const ends = subscription.cancel_at ?? subscription.items.data[0]?.current_period_end;
  const covers = subscription.status === "active" && !isEnding(subscription);
  const { error } = await plans.upsert({
    organization_id: organizationId,
    stripe_customer_id: idOf(subscription.customer),
    stripe_subscription_id: id,
    status: subscription.status,
    seats: subscription.items.data[0]?.quantity ?? 0,
    billing_period: periodOf(subscription),
    current_period_end: ends ? new Date(ends * 1000).toISOString() : null,
    is_ending: isEnding(subscription),
    // Until nobody it covers is paying for themselves.
    is_settled: !covers || state.own_plans.length === 0,
    updated_at: new Date().toISOString(),
  }, { onConflict: "organization_id" });
  if (error) throw new Error("Unable to save a salon’s plan.", { cause: error });
  if (problem) throw problem;
  if (!covers || !state.own_plans.length) return;

  const salon = safeName(state.name ?? "") || "Your salon";
  for (const own of state.own_plans) await endOwnPlan(stripe, own, salon);
  const settled = await salonService().from("salon_plans").update({ is_settled: true })
    .eq("organization_id", organizationId).eq("stripe_subscription_id", id);
  if (settled.error) throw new Error("Unable to save a salon’s plan.", { cause: settled.error });
}

/** Settles the salons whose bill is behind their team: one of them, or all. Returns how many failed. */
export async function settleBehind(organizationId?: string) {
  const { data, error } = await salonService()
    .rpc("unsettled_salon_plans", organizationId ? { p_organization_id: organizationId } : {});
  if (error) throw new Error("Unable to look for unsettled plans.", { cause: error });
  let failed = 0;
  for (const id of data as string[]) {
    try {
      await settleSalonPlan(id);
    } catch (error) {
      failed += 1;
      console.error("Unable to settle a salon’s plan.", id, error);
    }
  }
  return failed;
}

/**
 * After someone joined or left. That's already saved, so a problem here waits for the daily check.
 * It's also when there's something to tell people.
 */
export async function settleAfterChange(organizationId: string) {
  try {
    await settleBehind(organizationId);
  } catch (error) {
    console.error("Unable to update a salon’s bill.", error);
  }
  sendEmailsSoon();
}

/** The salon's own Stripe customer, so its card and invoices stay apart from the manager's. */
async function salonCustomer(stripe: Stripe, organizationId: string, { name, plan }: SalonPlanState, manager: { id: string; email?: string }) {
  if (plan) return plan.stripe_customer_id;
  const created = await stripe.customers.create(
    { name: name ?? undefined, email: manager.email, metadata: { qbg_team: organizationId } },
    { idempotencyKey: `team-customer-${organizationId}-${manager.id}` },
  );
  const { error } = await salonService().from("salon_plans").upsert(
    { organization_id: organizationId, stripe_customer_id: created.id },
    { onConflict: "organization_id", ignoreDuplicates: true },
  );
  if (error) throw new Error("Unable to save a salon’s customer.", { cause: error });
  // Another manager may have been a moment earlier.
  return (await salonPlanState(organizationId))?.plan?.stripe_customer_id ?? created.id;
}

/**
 * Opens a checkout for everyone the salon has chosen to pay for, by the month or the year. Returns
 * its client secret, "paying" if the salon already pays, or "nobody" if there is no one to pay for.
 * The caller has checked that `manager` manages the salon.
 */
export async function openSalonCheckout(
  organizationId: string, manager: { id: string; email?: string }, every: BillingPeriod,
): Promise<{ clientSecret: string } | "paying" | "nobody"> {
  const state = await salonPlanState(organizationId);
  if (!state) throw new Error("This salon is closed.");
  if (isBilled(state.plan)) return "paying";
  const { people } = state;
  if (people === 0) return "nobody";
  const stripe = getStripe();
  const price = await planPrice(stripe, { plan: "pro", every });
  if (!price) throw new Error("BlendIQ Pro is unavailable.");
  const customer = await salonCustomer(stripe, organizationId, state, manager);
  // Only one can be paid, so two managers can't both start a plan.
  const open = await stripe.checkout.sessions.list({ customer, status: "open", limit: 100 });
  for (const session of open.data) await stripe.checkout.sessions.expire(session.id);

  const metadata = { qbg_team: organizationId };
  const session = await stripe.checkout.sessions.create({
    ui_mode: "custom",
    mode: "subscription",
    customer,
    customer_update: { address: "auto" },
    line_items: [{ price: price.id, quantity: people }],
    discounts: [await teamCoupon(stripe, teamDiscount(people))],
    metadata,
    subscription_data: { metadata },
    // Checkout stays on this site, so offer only the methods that finish here.
    excluded_payment_method_types: ["amazon_pay", "cashapp", "crypto", "klarna"],
    return_url: `${SITE_URL}/account/organizations/${organizationId}/billing`,
    billing_address_collection: "required",
    phone_number_collection: { enabled: true },
  });
  if (!session.client_secret) throw new Error("Stripe checkout unavailable.");
  return { clientSecret: session.client_secret };
}

/** Starts the plan as soon as its checkout is paid. Stripe's webhook does the same if this doesn't run. */
export async function finishSalonCheckout(organizationId: string, sessionId: string) {
  if (!/^cs_(test|live)_[a-zA-Z0-9]+$/.test(sessionId)) throw new Error("Invalid checkout.");
  const session = await getStripe().checkout.sessions.retrieve(sessionId);
  if (session.metadata?.qbg_team !== organizationId || session.status !== "complete" || !session.subscription) {
    throw new Error("This checkout isn’t finished.");
  }
  await settleSalonPlan(organizationId, { subscriptionId: idOf(session.subscription) });
}
