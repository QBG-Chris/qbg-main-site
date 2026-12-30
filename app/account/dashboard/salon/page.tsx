import { redirect } from "next/navigation";
import { organizationPath } from "@/lib/organizations";
import { requireSalonManager } from "@/lib/salon/access";

/** Salon onboarding is part of Team now. This address is still in people's bookmarks. */
export default async function SalonOnboardingPage() {
  const { organizationId } = await requireSalonManager("/account/dashboard/salon");
  redirect(organizationPath(organizationId));
}
