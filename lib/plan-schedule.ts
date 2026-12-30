import "server-only";
import type Stripe from "stripe";
import type { BillingPeriod } from "@/lib/plan";

const idOf = (value: string | { id: string }) => (typeof value === "string" ? value : value.id);

type Line = { price: string; quantity: number };

/** Moves a subscription to other prices once the period that's paid for ends. Nothing is charged before. */
export async function moveAtPeriodEnd(stripe: Stripe, subscriptionId: string, { items, every, discounts }: {
  items: Line[];
  every: BillingPeriod;
  /** Stripe drops a discount from a phase that doesn't name it. */
  discounts?: { discount: string }[];
}) {
  const schedule = await stripe.subscriptionSchedules.create({ from_subscription: subscriptionId });
  const kept = discounts?.length ? { discounts } : {};
  try {
    const [phase] = schedule.phases;
    await stripe.subscriptionSchedules.update(schedule.id, {
      end_behavior: "release",
      proration_behavior: "none",
      phases: [
        {
          items: phase.items.map(({ price, quantity }) => ({ price: idOf(price), quantity })), ...kept,
          start_date: phase.start_date, end_date: phase.end_date,
        },
        { items, ...kept, duration: { interval: every, interval_count: 1 } },
      ],
    });
  } catch (error) {
    // A schedule without a second phase would only get in the way of later changes.
    await stripe.subscriptionSchedules.release(schedule.id);
    throw error;
  }
}
