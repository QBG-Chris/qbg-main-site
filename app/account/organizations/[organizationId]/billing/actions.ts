"use server";

import { revalidatePath } from "next/cache";
import type { FormResult } from "@/lib/form-result";
import { organizationPath, requireOrganizationManager } from "@/lib/organizations";
import { isBillingPeriod, type BillingPeriod } from "@/lib/plan";
import { finishSalonCheckout, openSalonCheckout } from "@/lib/salon-plans";

export async function startTeamPlan(organizationId: string, every: BillingPeriod): Promise<{ clientSecret?: string; error?: string }> {
  const { user } = await requireOrganizationManager(organizationId);
  if (!isBillingPeriod(every)) return { error: "Choose how often the salon pays." };
  try {
    // Without the browser key the payment form can't load, so don't open a checkout.
    if (!process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY) throw new Error("Stripe is not configured.");
    const checkout = await openSalonCheckout(organizationId, user, every);
    if (checkout === "paying") return { error: "The salon already has Teams. Refresh this page to see its plan." };
    if (checkout === "given") return { error: "The salon already has Teams at no cost, so there’s nothing to buy." };
    return checkout;
  } catch (error) {
    console.error("Couldn’t open a team’s checkout.", error);
    return { error: "Couldn’t open checkout. Refresh this page and try again." };
  }
}

export async function finishTeamPlan(organizationId: string, sessionId: string): Promise<FormResult> {
  await requireOrganizationManager(organizationId);
  try {
    await finishSalonCheckout(organizationId, sessionId);
  } catch (error) {
    // Stripe tells the webhook too, so the plan still starts.
    console.error("Couldn’t finish a team’s checkout.", error);
    return { error: "Not finished." };
  }
  revalidatePath(organizationPath(organizationId), "layout");
  return { success: "Teams is on. You can invite your team now." };
}
