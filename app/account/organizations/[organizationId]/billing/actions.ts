"use server";

import { revalidatePath } from "next/cache";
import type { FormResult } from "@/app/account/dashboard/locations/actions";
import { organizationPath, requireOrganizationManager } from "@/lib/organizations";
import { finishSalonCheckout, openSalonCheckout } from "@/lib/salon-plans";

export async function startTeamPlan(organizationId: string): Promise<{ clientSecret?: string; error?: string }> {
  const { user } = await requireOrganizationManager(organizationId);
  try {
    // Without the browser key the payment form can't load, so don't open a checkout.
    if (!process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY) throw new Error("Stripe is not configured.");
    const checkout = await openSalonCheckout(organizationId, user);
    if (checkout === "paying") return { error: "The salon already pays for its team. Refresh this page to see its plan." };
    if (checkout === "nobody") return { error: "The salon isn’t paying for anyone yet. Choose who it pays for first." };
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
  return { success: "The salon’s billing is on. Everyone it pays for has their plan now." };
}
