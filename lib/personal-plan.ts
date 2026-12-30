import "server-only";
import type Stripe from "stripe";
import { formatCents, planForLookupKey, PLANS } from "@/lib/plan";
import { salonService } from "@/lib/salon/access";
import { alertTeam } from "@/lib/site-alerts";

/**
 * Someone's own BlendIQ plan in Stripe, and the row in the shared database that unlocks it. Each
 * person has one Stripe customer, from before their first payment, so that two open checkouts can't
 * become two plans that nobody can see.
 */

const table = () => salonService().from("Subscriptions");
const idOf = (value: string | { id: string }) => (typeof value === "string" ? value : value.id);
const hasEnded = ({ status }: Stripe.Subscription) => status === "canceled" || status === "incomplete_expired";
const isEnding = (subscription: Stripe.Subscription) =>
  subscription.cancel_at_period_end || Boolean(subscription.cancel_at);
/** Pro is the only plan someone has themselves. Teams is their salon's: see lib/salon-plans.ts. */
const isPro = ({ items }: Stripe.Subscription) => planForLookupKey(items.data[0]?.price.lookup_key) === "pro";

/** Their Stripe customer, made the first time they go to pay. */
export async function personalCustomer(stripe: Stripe, user: { id: string; email?: string }, saved?: string | null) {
  if (saved) return saved;
  const created = await stripe.customers.create({ email: user.email, metadata: { qbg_user: user.id } });
  // Someone on Free may have no row yet, and someone with a gifted plan has one without a customer.
  const added = await table().upsert(
    { user_id: user.id, stripe_customer_id: created.id }, { onConflict: "user_id", ignoreDuplicates: true },
  );
  const kept = added.error ? added
    : await table().update({ stripe_customer_id: created.id }).eq("user_id", user.id).is("stripe_customer_id", null);
  if (kept.error) throw new Error("Unable to save a customer.", { cause: kept.error });
  // Another window may have been a moment earlier, and then its customer is the one that counts.
  const { data, error } = await table().select("stripe_customer_id").eq("user_id", user.id).single();
  if (error || !data.stripe_customer_id) throw new Error("Unable to read a customer.", { cause: error });
  return data.stripe_customer_id as string;
}

/** Closes checkouts that are still open in other windows, so that only the newest can be paid. */
export async function closeCheckouts(stripe: Stripe, customer: string) {
  const open = await stripe.checkout.sessions.list({ customer, status: "open", limit: 100 });
  for (const { id } of open.data) {
    await stripe.checkout.sessions.expire(id).catch((error) => {
      // It was paid just now, so its plan is there to be found.
      if ((error as { type?: string }).type !== "StripeInvalidRequestError") throw error;
    });
  }
}

/** The plan Stripe charges this customer for, even if the database hasn't heard of it. */
export async function currentPlan(stripe: Stripe, customer: string) {
  // Stripe leaves out the ones that were canceled.
  const { data } = await stripe.subscriptions.list({ customer, limit: 100 });
  return data.find((subscription) =>
    !["canceled", "incomplete", "incomplete_expired"].includes(subscription.status) && isPro(subscription)) ?? null;
}

/**
 * Saves what Stripe says about someone's own plan. `userId` is set for one that was just bought.
 * Without it, only the plan that's saved already is updated, so news of an old plan never cancels
 * the one that replaced it.
 */
export async function savePersonalPlan(stripe: Stripe, subscription: Stripe.Subscription, userId: string | null) {
  const item = subscription.items.data[0];
  const plan = isPro(subscription);
  const fields = {
    // A price this site doesn't know, such as an old one, leaves the plan they have.
    ...(plan && { tier: "pro" }),
    status: subscription.status,
    stripe_price_id: item?.price.id ?? null,
    current_period_end: item?.current_period_end ? new Date(item.current_period_end * 1000).toISOString() : null,
    // BlendIQ locks a plan once this passes. Only beta and gifted plans have an end date, and a
    // paid plan takes over their row, so Stripe's status decides from here on.
    expires_at: null,
    updated_at: new Date().toISOString(),
  };
  if (!userId) {
    const { error } = await table().update(fields).eq("stripe_subscription_id", subscription.id);
    if (error) throw error;
    return;
  }
  if (!plan || hasEnded(subscription)) return;

  const saved = await table().select("stripe_subscription_id").eq("user_id", userId).maybeSingle();
  if (saved.error) throw saved.error;
  const earlierId = saved.data?.stripe_subscription_id;
  if (earlierId && earlierId !== subscription.id) {
    const earlier = await stripe.subscriptions.retrieve(earlierId);
    // Checkout closes every other window first, so this takes two payments in the same second.
    if (!hasEnded(earlier)) {
      await alertTeam(
        "Someone is paying for two BlendIQ plans",
        `Stripe customers ${idOf(earlier.customer)} and ${idOf(subscription.customer)} belong to the same person. Cancel and refund ${earlierId}. ${subscription.id} is the one they have now.`,
      );
    }
  }
  // The shared schema uses user_id as the unique key for subscriptions.
  const { error } = await table().upsert(
    { ...fields, user_id: userId, stripe_customer_id: idOf(subscription.customer), stripe_subscription_id: subscription.id },
    { onConflict: "user_id" },
  );
  if (error) throw error;
}

/** Ends a plan that isn't being paid for. What was still owed for it isn't asked for any more. */
async function dropUnpaid(stripe: Stripe, { id }: Stripe.Subscription) {
  await stripe.subscriptions.cancel(id);
  const owed = await stripe.invoices.list({ subscription: id, status: "open", limit: 100 });
  for (const invoice of owed.data) await stripe.invoices.voidInvoice(invoice.id!);
}

/**
 * Sees to it that nothing is charged to this customer again, before their account is deleted. They
 * keep what they've paid for, in case the account isn't deleted after all. Safe to repeat.
 */
export async function stopPersonalPlans(stripe: Stripe, customer: string) {
  await closeCheckouts(stripe, customer);
  const { data } = await stripe.subscriptions.list({ customer, limit: 100 });
  for (const subscription of data) {
    // Stripe doesn't end a plan that has a change scheduled.
    if (subscription.schedule) await stripe.subscriptionSchedules.release(idOf(subscription.schedule));
    if (subscription.status !== "active" && subscription.status !== "trialing") await dropUnpaid(stripe, subscription);
    else if (!isEnding(subscription)) await stripe.subscriptions.update(subscription.id, { cancel_at_period_end: true });
  }
}

/**
 * Refunds what's left of the period a plan was paid for, to the card it was paid with. Stripe would
 * only put it toward a next bill, and there isn't one. Returns the cents. Safe to repeat: each payment
 * remembers what was refunded for this.
 */
async function refundUnused(stripe: Stripe, subscription: Stripe.Subscription) {
  const { id } = subscription;
  const preview = await stripe.invoices.createPreview({
    customer: idOf(subscription.customer), subscription: id,
    subscription_details: { cancel_now: true, proration_behavior: "create_prorations" },
  });
  const unused = Math.max(0, -preview.total);
  if (!unused) return 0;

  // An upgrade is paid for on an invoice of its own, so a period can have more than one. Nothing is
  // taken from an earlier period.
  const since = (subscription.items.data[0]?.current_period_start ?? 0) - 60 * 60;
  const paid = await stripe.invoices.list({
    subscription: id, status: "paid", created: { gte: since }, limit: 20, expand: ["data.payments"],
  });
  let refunded = 0;
  for (const { payments } of paid.data) {
    for (const { payment, amount_paid: amountPaid, status } of payments?.data ?? []) {
      if (status !== "paid" || !payment.payment_intent || refunded >= unused) continue;
      const intent = idOf(payment.payment_intent);
      const earlier = async () => (await stripe.refunds.list({ payment_intent: intent, limit: 100 })).data
        .filter((refund) => refund.status !== "failed" && refund.status !== "canceled");
      const ours = (refunds: Stripe.Refund[]) => refunds.find(({ metadata }) => metadata?.qbg_ended_plan === id);
      const before = await earlier();
      const done = ours(before);
      const left = (amountPaid ?? 0) - before.reduce((sum, { amount }) => sum + amount, 0);
      const amount = done?.amount ?? Math.min(unused - refunded, left);
      if (amount <= 0) continue;
      if (!done) {
        try {
          await stripe.refunds.create(
            { payment_intent: intent, amount, metadata: { qbg_ended_plan: id } },
            { idempotencyKey: `ended-plan-${id}-${intent}` },
          );
        } catch (error) {
          // The webhook and the page it came from can both get here in the same second. The one that
          // was later worked out a cent less.
          if ((error as { type?: string }).type !== "StripeIdempotencyError" || !ours(await earlier())) throw error;
        }
      }
      refunded += amount;
    }
  }
  return refunded;
}

/**
 * Ends someone's own plan today, because their salon covers them now, and refunds the time they
 * hadn't used. Returns null when there was nothing left to end.
 */
export async function endPlanNow(stripe: Stripe, subscriptionId: string) {
  const subscription = await stripe.subscriptions.retrieve(subscriptionId);
  const { name } = PLANS.pro;
  if (hasEnded(subscription)) {
    // The database hasn't heard.
    await savePersonalPlan(stripe, subscription, null);
    return null;
  }
  if (subscription.schedule) await stripe.subscriptionSchedules.release(idOf(subscription.schedule));
  let refunded = 0;
  if (subscription.status === "active") {
    try {
      refunded = await refundUnused(stripe, subscription);
    } catch (error) {
      // Some payments can't be refunded, such as one that's disputed. The plan mustn't renew either
      // way, so it goes on until it's used up and a person looks at it.
      if ((error as { type?: string }).type !== "StripeInvalidRequestError") throw error;
      if (isEnding(subscription)) return null;
      const ending = await stripe.subscriptions.update(subscriptionId, { cancel_at_period_end: true });
      await savePersonalPlan(stripe, ending, null);
      await alertTeam(
        "A refund didn’t go through",
        `A salon covers the person with Stripe subscription ${subscriptionId} now, but the unused time couldn’t be refunded: ${(error as Error).message} Their plan won’t renew. Refund them in Stripe, or leave it to run out.`,
      );
      return { name, refunded: null };
    }
    try {
      await stripe.subscriptions.cancel(subscriptionId);
    } catch (error) {
      // Someone else ended it between these two steps, and tells them about it.
      if (!hasEnded(await stripe.subscriptions.retrieve(subscriptionId))) throw error;
      return null;
    }
  } else {
    await dropUnpaid(stripe, subscription);
  }
  await savePersonalPlan(stripe, await stripe.subscriptions.retrieve(subscriptionId), null);
  return { name, refunded };
}

/** "We’ve refunded $4.50 for the time you hadn’t used." Empty when there was nothing to refund. */
export const describeRefund = (cents: number) =>
  cents > 0 ? `We’ve refunded ${formatCents(cents)} for the time you hadn’t used. It can take up to 10 days to show on your card.` : "";
