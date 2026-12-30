import { DashboardSection } from "@/components/business-dashboard/dashboard-ui";
import { extraSeats, FREE_ACCOUNTS, INCLUDED_SEATS, seatPriceOf } from "@/lib/plan";
import { TeamCheckout } from "./team-checkout";

const day = new Intl.DateTimeFormat("en-US", { dateStyle: "long", timeZone: "America/Chicago" });

/** What turning on Teams means, before anyone does. */
export function PayForTeam({ organizationId, people, given, isNew }: {
  organizationId: string;
  /** How many bookable people there are now, with the owner. */
  people: number;
  /** Teams the owner was given. */
  given: { ends_at: string | null } | null;
  /** The salon was just made, and this is the step after its name. */
  isNew: boolean;
}) {
  if (given && !given.ends_at) {
    return (
      <DashboardSection id="pay" title="BlendIQ Teams">
        <p className="text-sm">The salon has Teams at no cost, so there’s nothing to buy. Seats aren’t charged for either.</p>
      </DashboardSection>
    );
  }
  const extra = extraSeats(people);
  return (
    <DashboardSection
      id="pay" title={given ? "Keep Teams going" : "Turn on Teams"}
      description={given?.ends_at
        ? `The salon has Teams at no cost until ${day.format(new Date(given.ends_at))}. If you turn on billing now, it’s charged from today.`
        : isNew
          ? "Your salon is ready. This opens its pages, and then you can invite your team. Nothing has been charged yet."
          : "Nothing has been charged yet. The team’s pages open once you pay."}
    >
      <TeamCheckout organizationId={organizationId} people={people}>
        <ul className="list-disc space-y-2 pl-5 text-sm">
          <li>
            Teams includes {INCLUDED_SEATS} bookable people: the owner and 1 team member. They get everything in Pro.
            {extra > 0 && ` You have ${people} now, so this includes ${extra} extra ${extra === 1 ? "seat" : "seats"}.`}
          </li>
          <li>Each bookable team member after that is {seatPriceOf("month")} a month, or {seatPriceOf("year")} a year. They’re added to the same bill when they accept.</li>
          <li>Up to {FREE_ACCOUNTS} people who don’t take clients, such as front desk and managers, are free.</li>
          <li>Booth renters can pay for a Pro plan of their own instead of using a seat. You choose that person by person.</li>
          <li>If someone with a seat already pays for a plan of their own, it ends today and we refund the time they haven’t used.</li>
          <li>The owner and every manager can change the card, see invoices and invite people. Only the owner can stop, at any time.</li>
        </ul>
      </TeamCheckout>
    </DashboardSection>
  );
}
