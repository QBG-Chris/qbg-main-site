import "server-only";
import { getCurrentUser } from "@/lib/auth";
import createClient from "@/app/supabase/server";

/** The salon that pays for someone's BlendIQ Pro. `endsAt` is set once it has chosen to stop. */
export type PaidBy = { name: string; endsAt: string | null };

// Read with the caller's cookies. Only the webhook needs service-role access.
export async function getBillingAccount() {
  const user = await getCurrentUser();
  if (!user) return null;
  const supabase = await createClient();
  const [{ data, error }, salon] = await Promise.all([
    supabase
      .from("Subscriptions")
      .select("stripe_customer_id, stripe_subscription_id, status")
      .eq("user_id", user.id)
      .maybeSingle(),
    supabase.rpc("my_salon_plan"),
  ]);
  // A database that doesn't have salon plans yet has nobody paying for anyone.
  const salonError = salon.error?.code === "PGRST202" ? null : salon.error;
  if (error ?? salonError) throw new Error("Subscription lookup failed.", { cause: error ?? salonError });
  const paidBy: PaidBy | null = salon.data
    ? { name: salon.data.name || "Your salon", endsAt: salon.data.ends_at }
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
