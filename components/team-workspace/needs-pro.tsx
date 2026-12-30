import Link from "next/link";
import { Lock } from "lucide-react";
import { Button } from "@/components/ui/button";
import { managesPeople } from "@/lib/organization-roles";
import type { MyPlace } from "@/lib/organizations";
import { checkoutPath, FREE_ACCOUNTS, monthlyPrice } from "@/lib/plan";
import { sectionPath } from "@/lib/salon-sections";

/**
 * What someone on a team sees in place of its pages while they're closed, and how to open them: the
 * salon needs Teams, and someone who pays for their own Pro has to have started it.
 */
export function NeedsPro({ place, what = "This" }: { place: MyPlace; what?: string }) {
  const manages = managesPeople(place.role);
  const needsTeams = place.has_teams === false;
  const paysOwn = !needsTeams && place.billing === "individual";
  return (
    <section aria-labelledby="needs-pro" className="mt-7 max-w-3xl space-y-3 rounded-xl border border-border bg-card p-5 sm:p-6">
      <h2 id="needs-pro" className="flex items-center gap-2 text-lg font-semibold">
        <Lock aria-hidden className="size-4.5 shrink-0 text-primary" /> {what} opens with BlendIQ {needsTeams ? "Teams" : "Pro"}
      </h2>
      <p className="text-sm text-muted-foreground">
        {paysOwn ? "You pay for your own Pro here. Once it has started, this opens right away."
          : !needsTeams ? "The salon’s payment for your seat hasn’t gone through. This opens again as soon as it has. The owner and managers can fix it under Billing."
          : manages ? `Teams is for salons. It includes ${place.role === "owner" ? "you" : "the owner"} and 1 bookable team member for ${monthlyPrice("teams")} a month, and up to ${FREE_ACCOUNTS} free accounts for front desk and managers who don’t take clients.`
          : "The salon’s plan isn’t on right now. This opens as soon as it is. Ask the owner or a manager if it should be on already."}
      </p>
      {paysOwn
        ? <Button asChild><Link href={checkoutPath({ plan: "pro", every: "month" })}>Start BlendIQ Pro</Link></Button>
        : manages && <Button asChild><Link href={sectionPath(place.organization_id, "billing")}>{needsTeams ? "Turn on Teams" : "Open Billing"}</Link></Button>}
    </section>
  );
}
