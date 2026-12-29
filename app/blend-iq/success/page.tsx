import Link from "next/link";
import { Button } from "@/components/ui/button";
import { requireUser } from "@/lib/auth";
import Stripe from "stripe";
import { savePersonalPlan } from "@/lib/personal-plan";
import { planForLookupKey, PLANS, type PaidPlan } from "@/lib/plan";
import { createPageMetadata } from "@/lib/seo";

export const metadata = createPageMetadata({
  title: "Payment Confirmation",
  description: "BlendIQ payment confirmation.",
  path: "/blend-iq/success",
  noIndex: true,
});

/** Whether the plan is saved. If it isn't yet, the webhook sees to it. */
async function startPlan(stripe: Stripe, bought: string | Stripe.Subscription, userId: string) {
  try {
    const subscription = await stripe.subscriptions.retrieve(typeof bought === "string" ? bought : bought.id);
    await savePersonalPlan(stripe, subscription, userId);
    return subscription.status === "active";
  } catch (error) {
    console.error("Unable to start a plan that was just bought.", error);
    return false;
  }
}

export default async function SuccessPage({
  searchParams,
}: {
  searchParams: Promise<{ session_id?: string | string[] }>;
}) {
  const { session_id } = await searchParams;
  let confirmed = false;
  /** A bank payment can take days, and the plan is on in the meantime. */
  let processing = false;
  let started = false;
  let plan: PaidPlan | null = null;
  if (
    typeof session_id === "string" &&
    /^cs_(test|live)_[a-zA-Z0-9]+$/.test(session_id) &&
    process.env.STRIPE_SECRET_KEY
  ) {
    const user = await requireUser("/blend-iq/success?session_id=" + session_id);
    const stripe = new Stripe(process.env.STRIPE_SECRET_KEY);
    const session = await stripe.checkout.sessions
      .retrieve(session_id, { expand: ["line_items"] })
      .catch(() => null);
    confirmed =
      session?.client_reference_id === user.id &&
      session.mode === "subscription" &&
      session.status === "complete";
    if (confirmed && session?.subscription) {
      processing = session.payment_status === "unpaid";
      plan = planForLookupKey(session.line_items?.data[0]?.price?.lookup_key);
      // Stripe's webhook saves the plan as well. Doing it here means it's on by the time they're back in the app.
      started = await startPlan(stripe, session.subscription, user.id);
    }
  }
  return (
    <main className="qbg-container qbg-section flex min-h-[70vh] items-center justify-center">
      <div data-snow="card" className="w-full max-w-lg rounded-3xl border border-border bg-card p-8 shadow-xl shadow-primary/5">
        <p className="qbg-eyebrow">BlendIQ{plan && ` ${PLANS[plan].name}`}</p>
        <h1 className="mt-4 text-3xl font-bold">
          {confirmed ? "Checkout complete" : "We couldn’t confirm checkout"}
        </h1>
        <p role="status" className="mt-4 leading-7 text-muted-foreground">
          {confirmed
            ? `${processing ? "Your bank payment is on its way, and we’ll email you if it doesn’t go through. " : "Thanks for subscribing. "}${
                started ? "Your plan is on. Go back to BlendIQ and it’s there." : "Your plan starts in a moment, here and in BlendIQ."}`
            : "Check your account before trying again. If you were charged and your plan is missing, contact support."}
        </p>
        <div className="mt-6 flex flex-wrap gap-3">
          <Button asChild className="rounded-full">
            <Link href="/account">View account</Link>
          </Button>
          {!confirmed && (
            <Button asChild variant="outline" className="rounded-full">
              <Link href="/contact">Contact support</Link>
            </Button>
          )}
        </div>
      </div>
    </main>
  );
}
