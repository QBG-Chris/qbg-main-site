import { DashboardSection } from "@/components/business-dashboard/dashboard-ui";
import { TEAM_DISCOUNT } from "@/lib/plan";
import { TeamCheckout } from "./team-checkout";

const list = new Intl.ListFormat("en-US");

/** What turning on the salon's billing means, before anyone does. */
export function PayForTeam({ organizationId, names, people }: {
  organizationId: string;
  /** Who gets Pro from the salon. */
  names: string[];
  people: number;
}) {
  if (people === 0) {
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
    <DashboardSection id="pay" title="Turn on billing" description="Nothing has been charged yet. Everyone’s Pro starts once you pay.">
      <TeamCheckout organizationId={organizationId} people={people}>
        <ul className="list-disc space-y-2 pl-5 text-sm">
          <li className="wrap-anywhere">BlendIQ Pro for {list.format(names)}.</li>
          <li>
            You save {TEAM_DISCOUNT.each}% for each person the salon pays for, up to {TEAM_DISCOUNT.most}%, off the whole bill. It
            changes as people join and leave.
          </li>
          <li>Everyone else pays for their own Pro. You choose that person by person.</li>
          <li>If someone already pays for a plan of their own, theirs stops renewing. They keep it until the period they’ve paid for ends.</li>
          <li>The owner and every manager can change this, see invoices and invite people.</li>
          <li>You can stop at any time. Everyone keeps Pro until the period you’ve paid for ends.</li>
        </ul>
      </TeamCheckout>
    </DashboardSection>
  );
}
