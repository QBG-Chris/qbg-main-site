import "server-only";
import { getCurrentUser } from "@/lib/auth";
import createClient from "@/app/supabase/server";
import { isPaidPlan, type GivenPlan, type PaidBy, type PaidPlan } from "@/lib/plan";

export type { GivenPlan, PaidBy };

type Saved = { status: string | null; tier: string | null; expires_at: string | null };

/**
 * The paid plan someone has themselves, however they got it. The same rule as the database's
 * plan_private.own_tier, which is what BlendIQ goes by.
 */
function ownPlan(saved: Saved | null): PaidPlan | null {
  if (saved?.status !== "active" || (saved.expires_at && new Date(saved.expires_at) < new Date())) return null;
  const tier = saved.tier?.toLowerCase();
  return tier === "tester" ? "pro" : isPaidPlan(tier) ? tier : null;
}

// Read with the caller's cookies. Only the webhook needs service-role access.
export async function getBillingAccount() {
  const user = await getCurrentUser();
  if (!user) return null;
  const supabase = await createClient();
  const [{ data, error }, salon] = await Promise.all([
    supabase
      .from("Subscriptions")
      .select("stripe_customer_id, stripe_subscription_id, status, tier, expires_at")
      .eq("user_id", user.id)
      .maybeSingle(),
    supabase.rpc("my_salon_plan"),
  ]);
  // A database that doesn't have salon plans yet has nobody paying for anyone.
  const salonError = salon.error?.code === "PGRST202" ? null : salon.error;
  if (error ?? salonError) throw new Error("Subscription lookup failed.", { cause: error ?? salonError });
  // A database from before salons could pay for Plus doesn't say, and then it's Pro.
  const seat = isPaidPlan(salon.data?.tier) ? salon.data.tier : "pro";
  const own = ownPlan(data);
  // Someone who has more than their salon gives them manages their own plan as usual.
  const hasMore = seat === "plus" && own === "pro";
  const paidBy: PaidBy | null = salon.data && !hasMore
    ? { name: salon.data.name || "Your salon", endsAt: salon.data.ends_at, plan: seat }
    : null;
  // Every plan bought here has a Stripe subscription. One without was given to them.
  const given: GivenPlan | null = own && !data?.stripe_subscription_id ? { plan: own, endsAt: data?.expires_at ?? null } : null;
  return {
    user,
    customerId: data?.stripe_customer_id,
    subscriptionId: data?.stripe_subscription_id,
    paidBy,
    given,
    hasSubscription: Boolean(
      data?.stripe_subscription_id && !["canceled", "incomplete_expired"].includes(data.status),
    ),
  };
}
