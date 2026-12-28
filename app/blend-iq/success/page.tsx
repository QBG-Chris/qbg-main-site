import Link from "next/link";
import { Button } from "@/components/ui/button";
import { requireUser } from "@/lib/auth";
import Stripe from "stripe";
import { planForLookupKey, PLANS, type PaidPlan } from "@/lib/plan";
import { createPageMetadata } from "@/lib/seo";

export const metadata = createPageMetadata({
  title: "Payment Confirmation",
  description: "BlendIQ payment confirmation.",
  path: "/blend-iq/success",
  noIndex: true,
});

export default async function SuccessPage({
  searchParams,
}: {
  searchParams: Promise<{ session_id?: string | string[] }>;
}) {
  const { session_id } = await searchParams;
  let confirmed = false;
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
      session.status === "complete" &&
      (session.payment_status === "paid" || session.payment_status === "no_payment_required");
    if (confirmed) plan = planForLookupKey(session?.line_items?.data[0]?.price?.lookup_key);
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
            ? "Thanks for subscribing. Your account will update automatically."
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
