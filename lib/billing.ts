import "server-only";
import { getCurrentUser } from "@/lib/auth";
import createClient from "@/app/supabase/server";
import { isPaidPlan, type PaidBy } from "@/lib/plan";

export type { PaidBy };

// Read with the caller's cookies. Only the webhook needs service-role access.
export async function getBillingAccount() {
  const user = await getCurrentUser();
  if (!user) return null;
  const supabase = await createClient();
  const [{ data, error }, salon] = await Promise.all([
    supabase
      .from("Subscriptions")
      .select("stripe_customer_id, stripe_subscription_id, status, tier")
      .eq("user_id", user.id)
      .maybeSingle(),
    supabase.rpc("my_salon_plan"),
  ]);
  // A database that doesn't have salon plans yet has nobody paying for anyone.
  const salonError = salon.error?.code === "PGRST202" ? null : salon.error;
  if (error ?? salonError) throw new Error("Subscription lookup failed.", { cause: error ?? salonError });
  // A database from before salons could pay for Plus doesn't say, and then it's Pro.
  const seat = isPaidPlan(salon.data?.tier) ? salon.data.tier : "pro";
  // Someone who pays for more than their salon gives them manages their own plan as usual.
  const hasMore = seat === "plus" && data?.status === "active" && data.tier === "pro";
  const paidBy: PaidBy | null = salon.data && !hasMore
    ? { name: salon.data.name || "Your salon", endsAt: salon.data.ends_at, plan: seat }
    : null;
  return {
    user,
    customerId: data?.stripe_customer_id,
    subscriptionId: data?.stripe_subscription_id,
    paidBy,
    hasSubscription: Boolean(
      data?.stripe_subscription_id && !["canceled", "incomplete_expired"].includes(data.status),
    ),
  };
}
