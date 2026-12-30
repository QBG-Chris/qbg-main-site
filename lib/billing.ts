import "server-only";
import { getCurrentUser } from "@/lib/auth";
import createClient from "@/app/supabase/server";
import { graceEnd, type GivenPlan, type PaidBy, type PaidPlan } from "@/lib/plan";

export type { GivenPlan, PaidBy };

type Saved = {
  status: string | null; tier: string | null; expires_at: string | null; past_due_since: string | null;
  stripe_subscription_id: string | null; has_teams: boolean;
};

/**
 * The paid plan someone has themselves, however they got it. The same rules as the database's
 * plan_private.own_tier and given_teams, which are what BlendIQ goes by. Teams is only someone's own
 * when it was given to them. One that's paid for is the salon's.
 */
function ownPlan(saved: Saved | null): PaidPlan | null {
  if (!saved || (saved.expires_at && new Date(saved.expires_at) < new Date())) return null;
  // A payment that failed has a week to be fixed.
  const stillOn = saved.status === "past_due" && (graceEnd(saved.past_due_since) ?? 0) > new Date();
  if (saved.status !== "active" && !stillOn) return null;
  if (!["pro", "tester"].includes(saved.tier?.toLowerCase() ?? "")) return null;
  return saved.has_teams && !saved.stripe_subscription_id ? "teams" : "pro";
}

// Read with the caller's cookies. Only the webhook needs service-role access.
export async function getBillingAccount() {
  const user = await getCurrentUser();
  if (!user) return null;
  const supabase = await createClient();
  const [{ data, error }, salon] = await Promise.all([
    supabase
      .from("Subscriptions")
      .select("stripe_customer_id, stripe_subscription_id, status, tier, has_teams, expires_at, past_due_since")
      .eq("user_id", user.id)
      .maybeSingle(),
    supabase.rpc("my_salon_plan"),
  ]);
  // A database that doesn't have salon plans yet has nobody paying for anyone.
  const salonError = salon.error?.code === "PGRST202" ? null : salon.error;
  if (error ?? salonError) throw new Error("Subscription lookup failed.", { cause: error ?? salonError });
  const own = ownPlan(data);
  const paidBy: PaidBy | null = salon.data ? { name: salon.data.name || "Your salon", endsAt: salon.data.ends_at } : null;
  // Every plan bought here has a Stripe subscription. One without was given to them.
  const given: GivenPlan | null = own && !data?.stripe_subscription_id ? { plan: own, endsAt: data?.expires_at ?? null } : null;
  return {
    user,
    customerId: data?.stripe_customer_id,
    subscriptionId: data?.stripe_subscription_id,
    paidBy,
    given,
    /** Until when a payment that failed doesn't matter yet, which can have passed. */
    graceEndsAt: graceEnd(data?.past_due_since)?.toISOString() ?? null,
    hasSubscription: Boolean(
      data?.stripe_subscription_id && !["canceled", "incomplete_expired"].includes(data.status),
    ),
  };
}
