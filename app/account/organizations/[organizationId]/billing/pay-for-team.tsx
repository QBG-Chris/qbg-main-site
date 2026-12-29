import { DashboardSection } from "@/components/business-dashboard/dashboard-ui";
import { describeSeats, formatCents, hasSeats, PAID_PLANS, PLANS, seatCents, type PaidPlan, type Seats } from "@/lib/plan";
import { TeamCheckout } from "./team-checkout";

const list = new Intl.ListFormat("en-US");

/** What turning on the salon's billing means, before anyone does. */
export function PayForTeam({ organizationId, names, seats }: {
  organizationId: string;
  /** Who gets which plan from the salon. */
  names: Record<PaidPlan, string[]>;
  seats: Seats;
}) {
  if (!hasSeats(seats)) {
    return (
      <DashboardSection id="pay" title="Turn on billing">
        <p className="text-sm">
          The salon isn’t paying for anyone yet, so there’s nothing to buy. Choose who it pays for below, or invite someone
          under Team. People on commission are always paid for by the salon.
        </p>
      </DashboardSection>
    );
  }
  return (
    <DashboardSection id="pay" title="Turn on billing" description="Nothing has been charged yet. The plans below start once you pay.">
      <div className="space-y-5">
        <p>
          <strong className="text-2xl tabular-nums">{formatCents(seatCents(seats))}</strong> every month
          <span className="block text-sm text-muted-foreground">{describeSeats(seats)}</span>
        </p>
        <ul className="list-disc space-y-2 pl-5 text-sm">
          {PAID_PLANS.filter((plan) => names[plan].length > 0).map((plan) => (
            <li key={plan} className="wrap-anywhere">BlendIQ {PLANS[plan].name}: {list.format(names[plan])}.</li>
          ))}
          <li>Everyone else pays for their own plan. You choose that person by person.</li>
          <li>When someone the salon pays for joins, leaves or changes plan, your next bill makes up the difference.</li>
          <li>If someone already pays for a plan that this covers, theirs stops renewing. They keep it until the period they’ve paid for ends.</li>
          <li>The owner and every manager can change this, see invoices and invite people.</li>
          <li>You can stop at any time. Everyone keeps their plan until the period you’ve paid for ends.</li>
        </ul>
        <TeamCheckout organizationId={organizationId} />
      </div>
    </DashboardSection>
  );
}
