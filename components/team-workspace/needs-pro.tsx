import Link from "next/link";
import { Lock } from "lucide-react";
import { Button } from "@/components/ui/button";
import { managesPeople } from "@/lib/organization-roles";
import type { MyPlace } from "@/lib/organizations";
import { checkoutPath } from "@/lib/plan";
import { sectionPath } from "@/lib/salon-sections";

/** What someone on a team sees in place of its pages until their Pro has started, and how to start it. */
export function NeedsPro({ place, what = "This" }: { place: MyPlace; what?: string }) {
  const salonPays = place.billing === "organization";
  const manages = managesPeople(place.role);
  return (
    <section aria-labelledby="needs-pro" className="mt-7 max-w-3xl space-y-3 rounded-xl border border-border bg-card p-5 sm:p-6">
      <h2 id="needs-pro" className="flex items-center gap-2 text-lg font-semibold">
        <Lock aria-hidden className="size-4.5 shrink-0 text-primary" /> {what} opens with BlendIQ Pro
      </h2>
      <p className="text-sm text-muted-foreground">
        {!salonPays ? "Everyone on a team needs Pro, and you pay for yours. Once it has started, this opens right away."
          : manages ? "The salon pays for your Pro, and its billing isn’t on right now. This opens as soon as it is."
          : "The salon pays for your Pro, and its billing isn’t on right now. This opens as soon as it is. Ask the owner or a manager if it should be on already."}
      </p>
      {!salonPays
        ? <Button asChild><Link href={checkoutPath({ plan: "pro", every: "month" })}>Start BlendIQ Pro</Link></Button>
        : manages && <Button asChild><Link href={sectionPath(place.organization_id, "billing")}>Open Billing</Link></Button>}
    </section>
  );
}
