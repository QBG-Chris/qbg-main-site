import "server-only";
import type Stripe from "stripe";
import { offersYearly, PLANS, type PlanOption } from "@/lib/plan";

/** The Stripe price for a plan, or null when it isn't sold, is missing or isn't what this site says it costs. */
export async function planPrice(stripe: Stripe, { plan, every }: PlanOption) {
  if (every === "year" && !offersYearly()) return null;
  const { lookupKey, cents } = PLANS[plan][every];
  const prices = await stripe.prices.list({ lookup_keys: [lookupKey], active: true, type: "recurring", limit: 1 });
  const price = prices.data[0];
  return price?.recurring?.interval === every &&
    price.recurring.interval_count === 1 &&
    price.currency === "usd" &&
    price.unit_amount === cents
    ? price
    : null;
}
