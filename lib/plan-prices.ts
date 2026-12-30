import "server-only";
import type Stripe from "stripe";
import { offersYearly, PLANS, TEAM_SEAT, type BillingPeriod, type PlanOption } from "@/lib/plan";

/** A Stripe price by its lookup key, or null when it isn't sold, is missing or isn't what this site says it costs. */
async function findPrice(stripe: Stripe, { lookupKey, cents }: { lookupKey: string; cents: number | null }, every: BillingPeriod) {
  if (every === "year" && !offersYearly()) return null;
  const prices = await stripe.prices.list({ lookup_keys: [lookupKey], active: true, type: "recurring", limit: 1 });
  const price = prices.data[0];
  return price?.recurring?.interval === every &&
    price.recurring.interval_count === 1 &&
    price.currency === "usd" &&
    price.unit_amount === cents
    ? price
    : null;
}

export const planPrice = (stripe: Stripe, { plan, every }: PlanOption) => findPrice(stripe, PLANS[plan][every], every);

/** What a salon pays for each bookable person beyond the ones Teams includes. */
export const seatPrice = (stripe: Stripe, every: BillingPeriod) => findPrice(stripe, TEAM_SEAT[every], every);

/** Whether a line of a subscription is for extra seats, and not for the plan itself. */
export const isSeat = ({ price }: Pick<Stripe.SubscriptionItem, "price">) =>
  Object.values(TEAM_SEAT).some(({ lookupKey }) => lookupKey === price.lookup_key);

/** The lines of a subscription with their prices for another period, or null when one of those isn't sold. */
export async function itemsPaid(stripe: Stripe, { items }: Stripe.Subscription, to: PlanOption) {
  const moved: { id: string; price: string }[] = [];
  for (const item of items.data) {
    const price = isSeat(item) ? await seatPrice(stripe, to.every) : await planPrice(stripe, to);
    if (!price) return null;
    moved.push({ id: item.id, price: price.id });
  }
  return moved;
}
