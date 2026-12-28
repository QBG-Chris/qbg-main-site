import { DashboardSection } from "@/components/business-dashboard/dashboard-ui";
import { monthlyPrice, PLANS, teamPrice } from "@/lib/plan";
import { TeamCheckout } from "./team-checkout";

/** What paying for everyone means, before anyone does. */
export function PayForTeam({ organizationId, names, people }: { organizationId: string; names: string[]; people: number }) {
  return (
    <DashboardSection id="pay" title="Pay for your team" description="Now, each person pays for their own BlendIQ.">
      <div className="space-y-5">
        <p>
          <strong className="text-2xl tabular-nums">{teamPrice(people)}</strong> every month
          <span className="block text-sm text-muted-foreground">
            {people === 1 ? "1 person" : `${people} people`} at {monthlyPrice("pro")} each
          </span>
        </p>
        <ul className="list-disc space-y-2 pl-5 text-sm">
          <li className="wrap-anywhere">Everyone gets BlendIQ Pro: {new Intl.ListFormat("en-US").format(names)}.</li>
          <li>When someone joins, you pay {monthlyPrice("pro")} a month more. When someone leaves, you pay that much less. Your next bill makes up the difference.</li>
          <li>If someone already pays for a plan, theirs stops renewing. They keep it until the period they’ve paid for ends.</li>
          <li>The owner and every manager can change this, see invoices and invite people.</li>
          <li>You can stop at any time. Everyone keeps {PLANS.pro.name} until the period you’ve paid for ends.</li>
        </ul>
        <TeamCheckout organizationId={organizationId} />
      </div>
    </DashboardSection>
  );
}
