import "server-only";
import type Stripe from "stripe";
import type { BillingPeriod } from "@/lib/plan";

const idOf = (value: string | { id: string }) => (typeof value === "string" ? value : value.id);

/** Moves a subscription to another price once the period that's paid for ends. Nothing is charged before. */
export async function moveAtPeriodEnd(stripe: Stripe, subscriptionId: string, { price, every, quantity = 1, discounts }: {
  price: string;
  every: BillingPeriod;
  quantity?: number;
  /** Stripe drops a discount from a phase that doesn't name it. */
  discounts?: { coupon: string }[];
}) {
  const schedule = await stripe.subscriptionSchedules.create({ from_subscription: subscriptionId });
  try {
    const [phase] = schedule.phases;
    const { price: paid, quantity: now } = phase.items[0];
    await stripe.subscriptionSchedules.update(schedule.id, {
      end_behavior: "release",
      proration_behavior: "none",
      phases: [
        { items: [{ price: idOf(paid), quantity: now }], ...(discounts && { discounts }), start_date: phase.start_date, end_date: phase.end_date },
        { items: [{ price, quantity }], ...(discounts && { discounts }), duration: { interval: every, interval_count: 1 } },
      ],
    });
  } catch (error) {
    // A schedule without a second phase would only get in the way of later changes.
    await stripe.subscriptionSchedules.release(schedule.id);
    throw error;
  }
}
