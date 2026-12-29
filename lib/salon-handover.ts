import "server-only";
import Stripe from "stripe";
import { requireUser } from "@/lib/auth";
import { getMyHandovers } from "@/lib/organizations";
import { salonService } from "@/lib/salon/access";
import { salonPlanState, settleSalonPlan } from "@/lib/salon-plans";
import { alertTeam } from "@/lib/site-alerts";

/**
 * Taking over a salon that's being charged. The new owner's card goes on the salon's billing first,
 * then the salon changes hands, and then the old owner's card comes off. So nobody pays for a salon
 * that isn't theirs, and there's never a moment without a card.
 */

const idOf = (value: string | { id: string } | null | undefined) => (typeof value === "string" ? value : value?.id);

/** The offer has to be the signed-in person's own. The database checks that again when they accept. */
async function myOffer(organizationId: string) {
  const user = await requireUser("/account");
  const offer = (await getMyHandovers()).find((mine) => mine.organization_id === organizationId);
  const plan = offer && (await salonPlanState(organizationId))?.plan;
  if (!plan?.stripe_subscription_id) throw new Error("There’s no such offer.");
  if (!process.env.STRIPE_SECRET_KEY) throw new Error("Billing is not configured.");
  return {
    user, name: offer!.name, stripe: new Stripe(process.env.STRIPE_SECRET_KEY),
    customer: plan.stripe_customer_id, subscriptionId: plan.stripe_subscription_id,
  };
}

export async function startHandoverCard(organizationId: string) {
  const { stripe, customer, user } = await myOffer(organizationId);
  const intent = await stripe.setupIntents.create({
    customer, usage: "off_session", metadata: { qbg_handover: user.id },
    automatic_payment_methods: { enabled: true, allow_redirects: "never" },
  });
  if (!intent.client_secret) throw new Error("Payment method setup unavailable.");
  return intent.client_secret;
}

/** Returns why the database refused, in words for the new owner, or nothing once the salon is theirs. */
export async function acceptWithCard(organizationId: string, setupIntentId: string): Promise<string | undefined> {
  if (!/^seti_\w+$/.test(setupIntentId)) throw new Error("Invalid setup.");
  const { user, name, stripe, customer, subscriptionId } = await myOffer(organizationId);
  const intent = await stripe.setupIntents.retrieve(setupIntentId);
  const method = idOf(intent.payment_method);
  if (idOf(intent.customer) !== customer || intent.metadata?.qbg_handover !== user.id || intent.status !== "succeeded" || !method) {
    throw new Error("Payment method setup incomplete.");
  }

  const [before, subscription] = await Promise.all([
    stripe.customers.retrieve(customer), stripe.subscriptions.retrieve(subscriptionId),
  ]);
  if (before.deleted) throw new Error("The salon’s billing is gone.");
  const charge = async (forCustomer: string | undefined, forSubscription: string | undefined) => {
    await stripe.customers.update(customer, { invoice_settings: { default_payment_method: forCustomer ?? "" } });
    await stripe.subscriptions.update(subscriptionId, { default_payment_method: forSubscription ?? "" });
  };
  const undo = async () => {
    await charge(idOf(before.invoice_settings.default_payment_method), idOf(subscription.default_payment_method));
    await stripe.paymentMethods.detach(method);
  };
  try {
    await charge(method, method);
  } catch (error) {
    await undo();
    throw error;
  }
  const { error } = await salonService().rpc("finish_handover", { p_organization_id: organizationId, p_user_id: user.id });
  if (error) {
    // It isn't their salon, so it mustn't be their card.
    await undo();
    if (error.code === "P0001") return error.message;
    throw new Error("Unable to hand a salon over.", { cause: error });
  }

  // The salon is theirs from here on. What's left only tidies up after the last owner.
  try {
    await stripe.customers.update(customer, { email: user.email, phone: "", address: "", ...(name && { name }) });
    const { data } = await stripe.paymentMethods.list({ customer, limit: 100 });
    for (const { id } of data) if (id !== method) await stripe.paymentMethods.detach(id);
    await settleSalonPlan(organizationId, { retry: true });
  } catch (error) {
    console.error("Unable to clear an earlier owner’s billing details.", error);
    await alertTeam(
      "An earlier owner’s card may still be on a salon’s billing",
      `Salon ${organizationId} changed hands and is charged to its new owner’s card. Check Stripe customer ${customer}, and remove any other payment method.`,
    );
  }
}
