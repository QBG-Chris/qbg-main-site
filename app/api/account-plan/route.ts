import { createClient } from "@supabase/supabase-js";
import Stripe from "stripe";
import { stopPersonalPlans } from "@/lib/personal-plan";
import { salonService } from "@/lib/salon/access";

/**
 * Stops the plan of someone who is deleting their account, so that nobody goes on being charged for
 * an account they can't sign in to. BlendIQ's `delete-account` function calls this with the person's
 * own access token, and deletes nothing unless it answers `stopped`.
 */
const respond = (body: object, status = 200) => Response.json(body, { status, headers: { "Cache-Control": "no-store" } });

export async function DELETE(request: Request) {
  const token = request.headers.get("authorization")?.match(/^Bearer (\S+)$/i)?.[1];
  if (!token) return respond({ error: "Sign in first." }, 401);
  try {
    const supabase = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
      auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    });
    const { data: { user } } = await supabase.auth.getUser(token);
    if (!user) return respond({ error: "Sign in first." }, 401);

    const { data, error } = await salonService().from("Subscriptions")
      .select("stripe_customer_id").eq("user_id", user.id).maybeSingle();
    if (error) throw error;
    if (data?.stripe_customer_id) {
      if (!process.env.STRIPE_SECRET_KEY) throw new Error("Billing is not configured.");
      await stopPersonalPlans(new Stripe(process.env.STRIPE_SECRET_KEY), data.stripe_customer_id);
    }
    return respond({ stopped: true });
  } catch (error) {
    console.error("Unable to stop the plan of someone who is deleting their account.", error);
    return respond({ error: "The plan couldn’t be stopped." }, 500);
  }
}
