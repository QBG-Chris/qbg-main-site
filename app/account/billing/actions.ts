"use server";

import { revalidatePath } from "next/cache";
import type { FormResult } from "@/lib/form-result";
import { isBillingPeriod, isPaidPlan, PLANS, type PlanOption } from "@/lib/plan";
import {
  billingPath,
  changePlan,
  createCardSetup,
  finishCardSetup,
  keepPlan,
  openInvoicePayment,
  setPlanCancellation,
  teamOf,
  updateBillingProfile,
  type BillingProfile,
  type BillingScope,
} from "@/lib/self-service-billing";

// Each helper finds the signed-in person's own Stripe customer before acting.
export async function startCardUpdate(scope: BillingScope): Promise<{ clientSecret?: string; error?: string }> {
  try {
    return { clientSecret: await createCardSetup(scope) };
  } catch (error) {
    console.error("Couldn’t start a payment method update.", error);
    return { error: "Couldn’t open the payment form. Refresh this page and try again." };
  }
}

export async function finishCardUpdate(scope: BillingScope, setupIntentId: string, automatic: boolean): Promise<FormResult> {
  try {
    await finishCardSetup(scope, setupIntentId, automatic === true);
  } catch (error) {
    console.error("Couldn’t finish a payment method update.", error);
    return { error: automatic
      ? "Couldn’t turn on card payments. Refresh this page to check how your rent is paid, then try again."
      : "Couldn’t save your payment method. Your previous one is still in use. Try again." };
  }
  revalidatePath(billingPath(scope));
  return { success: automatic ? "Automatic card payments are on." : "Payment method updated." };
}

export async function startInvoicePayment(
  scope: BillingScope, invoiceId: string,
): Promise<{ clientSecret?: string; paymentMethod?: string; error?: string }> {
  try {
    return await openInvoicePayment(scope, invoiceId);
  } catch (error) {
    console.error("Couldn’t start an invoice payment.", error);
    return { error: "Couldn’t start this payment. Refresh this page to check the invoice, then try again." };
  }
}

function parseProfile(value: BillingProfile): BillingProfile | null {
  const text = (input: unknown, limit = 200) =>
    typeof input === "string" && input.length <= limit ? input.trim() : null;
  const profile = {
    name: text(value?.name),
    email: text(value?.email, 254),
    phone: text(value?.phone, 20),
    address: {
      line1: text(value?.address?.line1),
      line2: text(value?.address?.line2),
      city: text(value?.address?.city),
      state: text(value?.address?.state),
      postal_code: text(value?.address?.postal_code, 20),
      country: text(value?.address?.country, 2),
    },
  };
  const complete = [profile.name, profile.phone, profile.email, ...Object.values(profile.address)].every((field) => field !== null);
  return complete && profile.name && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(profile.email ?? "") && /^[A-Z]{2}$/.test(profile.address.country ?? "")
    ? (profile as BillingProfile)
    : null;
}

export async function saveBillingProfile(scope: BillingScope, value: BillingProfile): Promise<FormResult> {
  const profile = parseProfile(value);
  if (!profile) return { error: "Enter your name, a valid email address and your billing address." };
  try {
    await updateBillingProfile(scope, profile);
  } catch (error) {
    console.error("Couldn’t save billing details.", error);
    return { error: "Couldn’t save your billing details. Try again." };
  }
  revalidatePath(billingPath(scope));
  return { success: "Billing details updated." };
}

export async function switchPlan(scope: BillingScope, { plan, every }: PlanOption, quotedAt: number | null): Promise<FormResult> {
  if (!isPaidPlan(plan) || !isBillingPeriod(every)) return { error: "Choose a plan." };
  let result: Awaited<ReturnType<typeof changePlan>>;
  try {
    result = await changePlan({ plan, every }, typeof quotedAt === "number" ? quotedAt : null, scope);
  } catch (error) {
    console.error("Couldn’t change a plan.", error);
    return { error: "Couldn’t change your plan. Refresh this page to check it, then try again." };
  }
  revalidatePath(billingPath(scope));
  if (result === "unpaid")
    return { warning: "Your payment didn’t go through, so your plan hasn’t changed. Pay the open invoice below within a day to finish." };
  if (teamOf(scope)) {
    return { success: result === "changed" ? `The salon pays ${every}ly now.` : `The salon pays ${every}ly once the period it’s paid for ends.` };
  }
  const name = `BlendIQ ${PLANS[plan].name}, paid ${every}ly`;
  return { success: result === "changed"
    ? `You’re on ${name}. The app shows a new plan in a moment.`
    : `You’ll move to ${name}, when the period you’ve paid for ends.` };
}

export async function stayOnPlan(scope: BillingScope): Promise<FormResult> {
  try {
    await keepPlan(scope);
  } catch (error) {
    console.error("Couldn’t undo a plan change.", error);
    return { error: "Couldn’t update your plan. Refresh this page and try again." };
  }
  revalidatePath(billingPath(scope));
  return { success: teamOf(scope) ? "The salon keeps paying as it does now." : "You’ll stay on your plan." };
}

export async function changePlanCancellation(
  scope: BillingScope, cancel: boolean, _: FormResult, form: FormData,
): Promise<FormResult> {
  const reason = form.get("reason");
  try {
    await setPlanCancellation(scope, cancel, typeof reason === "string" ? reason : null);
  } catch (error) {
    console.error("Couldn’t change a plan’s cancellation.", error);
    return { error: "Couldn’t update your plan. Refresh this page and try again." };
  }
  revalidatePath(billingPath(scope));
  if (scope !== "blendiq") return { success: cancel ? "The salon will stop paying when this period ends." : "The salon will keep paying for the team." };
  return { success: cancel ? "Your plan is set to end." : "Your plan will keep renewing." };
}
