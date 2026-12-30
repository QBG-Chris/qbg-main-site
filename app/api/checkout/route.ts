import Stripe from "stripe";
import { NextResponse } from "next/server";
import { describeGiven, givenCovers, isBillingPeriod, salonCovers } from "@/lib/plan";
import { planPrice } from "@/lib/plan-prices";
import { getBillingAccount } from "@/lib/billing";
import { closeCheckouts, currentPlan, personalCustomer, savePersonalPlan } from "@/lib/personal-plan";
import { SITE_URL } from "@/lib/seo";

const getStripe = () => {
  if (!process.env.STRIPE_SECRET_KEY) throw new Error("Stripe is not configured.");
  return new Stripe(process.env.STRIPE_SECRET_KEY);
};

// These send customers to another site to approve the payment. Checkout stays on
// this page, so offer only the methods that finish here.
const REDIRECT_PAYMENT_METHODS: Stripe.Checkout.SessionCreateParams.ExcludedPaymentMethodType[] = [
  "amazon_pay",
  "cashapp",
  "crypto",
  "klarna",
];

const alreadySubscribed = () =>
  NextResponse.json({ error: "You already have a subscription. Manage it from your account." }, { status: 409 });

export async function POST(req: Request) {
  try {
    const account = await getBillingAccount();
    if (!account) return NextResponse.json({ error: "Please sign in to subscribe." }, { status: 401 });
    const body = await req.json().catch(() => null);
    const plan = body?.plan;
    const every = body?.every ?? "month";
    // Teams is bought for a salon, under its own Billing.
    if (plan !== "pro" || !isBillingPeriod(every)) {
      return NextResponse.json({ error: "Invalid subscription plan." }, { status: 400 });
    }
    if (account.hasSubscription) return alreadySubscribed();
    if (salonCovers(account.paidBy)) {
      return NextResponse.json(
        { error: `${account.paidBy!.name} already covers your BlendIQ.` },
        { status: 409 },
      );
    }
    if (account.given && givenCovers(account.given)) {
      return NextResponse.json({ error: `${describeGiven(account.given)} There’s nothing to buy.` }, { status: 409 });
    }
    // Without the browser key the payment form cannot load, so don't open a session.
    if (!process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY) throw new Error("Stripe is not configured.");
    const stripe = getStripe();
    const price = await planPrice(stripe, { plan, every });
    if (!price) {
      return NextResponse.json({ error: "This plan is temporarily unavailable." }, { status: 503 });
    }

    const customer = await personalCustomer(stripe, account.user, account.customerId);
    // Only one can be paid, so two windows can't each start a plan.
    await closeCheckouts(stripe, customer);
    const paid = await currentPlan(stripe, customer);
    if (paid) {
      // They paid a moment ago, or Stripe's news of it never arrived.
      await savePersonalPlan(stripe, paid, account.user.id);
      return alreadySubscribed();
    }

    const session = await stripe.checkout.sessions.create({
      ui_mode: "custom",
      mode: "subscription",
      client_reference_id: account.user.id,
      customer,
      customer_update: { address: "auto", name: "auto" },
      line_items: [
        {
          price: price.id,
          quantity: 1,
        },
      ],
      excluded_payment_method_types: REDIRECT_PAYMENT_METHODS,
      return_url: `${SITE_URL}/blend-iq/success?session_id={CHECKOUT_SESSION_ID}`,
      billing_address_collection: "required",
      phone_number_collection: { enabled: true },
    });
    if (!session.client_secret) throw new Error("Stripe checkout unavailable.");

    return NextResponse.json(
      { clientSecret: session.client_secret },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    console.error("Stripe checkout creation failed.", error);

    return NextResponse.json({ error: "Unable to create checkout session" }, { status: 500 });
  }
}
