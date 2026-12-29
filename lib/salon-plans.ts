import "server-only";
import Stripe from "stripe";
import { emailHtml, safeName, sendEmail } from "@/lib/mail";
import { hasSeats, PAID_PLANS, planForLookupKey, PLANS, type PaidPlan, type Seats } from "@/lib/plan";
import { planPrice } from "@/lib/plan-prices";
import { salonService } from "@/lib/salon/access";
import { SITE_URL } from "@/lib/seo";

/**
 * A salon that pays for its people's BlendIQ has one Stripe subscription, with an item for Plus and
 * one for Pro, and a seat in one of them for each person it pays for. Whoever runs the salon chooses
 * the plan and who pays, person by person. Stripe metadata `qbg_team` names the salon. The database
 * gives each of them their plan while the subscription is active (BlendIQ's `member_terms` migration).
 *
 * People join and leave in the app, so nothing here trusts a count or an event it's handed.
 * `settleSalonPlan` reads the team and the subscription as they are now and makes them agree. It's
 * safe to run at any time, and any number of times.
 */

type SalonPlan = {
  stripe_customer_id: string;
  stripe_subscription_id: string | null;
  status: string | null;
  /** Seats of Pro, which were the only kind once. */
  seats: number;
  plus_seats?: number;
  current_period_end: string | null;
  is_ending: boolean;
  is_settled: boolean;
};

export type SalonPlanState = {
  name: string | null;
  /** How many people the salon pays for Pro for. */
  people: number;
  /** The same for Plus. Missing in a database from before there was a choice. */
  plus_people?: number;
  plan: SalonPlan | null;
  /** What people pay for themselves that their `seat` in the salon's plan replaces. */
  own_plans: { subscription_id: string; email: string | null; seat?: PaidPlan }[];
};

export const seatsOf = ({ people, plus_people }: SalonPlanState): Seats => ({ plus: plus_people ?? 0, pro: people });

/** The plan that an item of a salon's subscription is for. An old price can only be for Pro. */
const planOfItem = ({ price }: Stripe.SubscriptionItem): PaidPlan => planForLookupKey(price.lookup_key) ?? "pro";
const itemFor = (subscription: Stripe.Subscription, plan: PaidPlan) =>
  subscription.items.data.find((item) => planOfItem(item) === plan);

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

/** Stops someone's own plan from renewing, because their salon pays now. They keep what they've paid for. */
async function endOwnPlan(stripe: Stripe, own: SalonPlanState["own_plans"][number], salon: string) {
  const subscription = await stripe.subscriptions.retrieve(own.subscription_id);
  if (hasEnded(subscription.status) || isEnding(subscription)) return;
  // Stripe doesn't end a plan that has a change scheduled.
  if (subscription.schedule) await stripe.subscriptionSchedules.release(idOf(subscription.schedule));
  await stripe.subscriptions.update(subscription.id, { cancel_at_period_end: true });
  if (!own.email) return;

  const item = subscription.items.data[0];
  const plan = planForLookupKey(item?.price.lookup_key);
  const until = item?.current_period_end
    ? new Date(item.current_period_end * 1000).toLocaleDateString("en-US", { dateStyle: "long", timeZone: "America/Chicago" })
    : "the end of the period you’ve paid for";
  const body = `${salon} now pays for your BlendIQ ${PLANS[own.seat ?? "pro"].name}. Your own BlendIQ ${plan ? PLANS[plan].name : "plan"} won’t renew, so you won’t be charged for it again. It ends on ${until}.`;
  const note = "If you leave the team, or the salon stops paying, you can choose a plan of your own again.";
  try {
    await sendEmail({
      to: own.email,
      subject: `${salon} now pays for your BlendIQ`,
      text: `${body}\n${SITE_URL}/account/billing\n\n${note}`,
      html: emailHtml({ heading: "Your salon pays for BlendIQ now", body, button: "See your billing", href: `${SITE_URL}/account/billing`, note }),
    });
  } catch (error) {
    // Their billing page says the same.
    console.error("Unable to email someone whose salon now pays.", error);
  }
}

/**
 * Makes a salon's bill match its team, and saves what Stripe says about it. `subscriptionId` is set
 * for a subscription that was just paid for.
 */
export async function settleSalonPlan(organizationId: string, subscriptionId?: string) {
  const state = await salonPlanState(organizationId);
  const id = subscriptionId ?? state?.plan?.stripe_subscription_id;
  if (!id) return;
  const stripe = getStripe();
  let subscription = await stripe.subscriptions.retrieve(id);
  if (subscription.metadata?.qbg_team !== organizationId) throw new Error("This plan belongs to another salon.");
  const ended = hasEnded(subscription.status);

  if (!state) {
    // Nobody is left to use it, or to stop it.
    if (!ended && !isEnding(subscription)) await stripe.subscriptions.cancel(id, { prorate: true });
    return;
  }
  // News of an earlier plan must never replace the one they have now.
  if (ended && isBilled(state.plan) && state.plan.stripe_subscription_id !== id) return;

  const seats = seatsOf(state);
  if (["active", "past_due", "unpaid", "trialing"].includes(subscription.status)) {
    const items: Stripe.SubscriptionUpdateParams.Item[] = [];
    for (const plan of PAID_PLANS) {
      const item = itemFor(subscription, plan);
      if (item) {
        // A plan nobody has any more comes off the bill. With nobody left in either, a subscription
        // still needs an item, so it waits at 0 for whoever is next.
        if (seats[plan] === 0 && hasSeats(seats)) items.push({ id: item.id, deleted: true });
        else if (item.quantity !== seats[plan]) items.push({ id: item.id, quantity: seats[plan] });
      } else if (seats[plan] > 0) {
        const price = await planPrice(stripe, { plan, every: "month" });
        if (!price) throw new Error(`BlendIQ ${PLANS[plan].name} is unavailable.`);
        items.push({ price: price.id, quantity: seats[plan] });
      }
    }
    if (items.length) {
      // The next bill makes up the difference, so nobody waits for a payment to join.
      subscription = await stripe.subscriptions.update(id, { items, proration_behavior: "create_prorations" });
    }
  }

  const plans = salonService().from("salon_plans");
  const billed = (plan: PaidPlan) => itemFor(subscription, plan)?.quantity ?? 0;
  const ends = subscription.cancel_at ?? subscription.items.data[0]?.current_period_end;
  const covers = subscription.status === "active" && !isEnding(subscription);
  const { error } = await plans.upsert({
    organization_id: organizationId,
    stripe_customer_id: idOf(subscription.customer),
    stripe_subscription_id: id,
    status: subscription.status,
    seats: billed("pro"),
    // A database from before there was a choice doesn't have this column.
    ...(state.plus_people !== undefined && { plus_seats: billed("plus") }),
    current_period_end: ends ? new Date(ends * 1000).toISOString() : null,
    is_ending: isEnding(subscription),
    // Until nobody it covers is paying for themselves.
    is_settled: !covers || state.own_plans.length === 0,
    updated_at: new Date().toISOString(),
  }, { onConflict: "organization_id" });
  if (error) throw new Error("Unable to save a salon’s plan.", { cause: error });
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

/** After someone joined or left. That's already saved, so a problem here waits for the daily check. */
export async function settleAfterChange(organizationId: string) {
  try {
    await settleBehind(organizationId);
  } catch (error) {
    console.error("Unable to update a salon’s bill.", error);
  }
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
 * Opens a checkout for everyone the salon has chosen to pay for. Returns its client secret, "paying"
 * if the salon already pays, or "nobody" if there is no one to pay for. The caller has checked that
 * `manager` manages the salon.
 */
export async function openSalonCheckout(
  organizationId: string, manager: { id: string; email?: string },
): Promise<{ clientSecret: string } | "paying" | "nobody"> {
  const state = await salonPlanState(organizationId);
  if (!state) throw new Error("This salon is closed.");
  if (isBilled(state.plan)) return "paying";
  const seats = seatsOf(state);
  if (!hasSeats(seats)) return "nobody";
  const stripe = getStripe();
  const lines = await Promise.all(PAID_PLANS.filter((plan) => seats[plan] > 0).map(async (plan) => {
    const price = await planPrice(stripe, { plan, every: "month" });
    if (!price) throw new Error(`BlendIQ ${PLANS[plan].name} is unavailable.`);
    return { price: price.id, quantity: seats[plan] };
  }));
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
    line_items: lines,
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
  await settleSalonPlan(organizationId, idOf(session.subscription));
}
