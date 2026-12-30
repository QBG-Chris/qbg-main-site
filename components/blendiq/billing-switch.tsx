import type { ReactNode } from "react";
import { offersYearly, priceOf, seatPriceOf, yearlySaving, type PaidPlan } from "@/lib/plan";
import { cn } from "@/lib/utils";

const choice =
  "flex min-h-11 cursor-pointer items-center rounded-full px-5 text-sm font-semibold text-muted-foreground transition-colors hover:text-foreground has-checked:bg-primary has-checked:text-primary-foreground has-focus-visible:ring-3 has-focus-visible:ring-ring/50";

/**
 * Shows prices by the month or by the year. Whatever holds this and the prices needs the class
 * `group/prices`. The prices look at the choice themselves, so it works before any JavaScript has loaded.
 */
export function BillingSwitch({ className }: { className?: string }) {
  if (!offersYearly()) return null;
  return (
    <fieldset className={cn("inline-flex rounded-full border border-border bg-card p-1", className)}>
      <legend className="sr-only">Show prices</legend>
      <label className={choice}><input type="radio" name="prices" className="sr-only" defaultChecked />Monthly</label>
      <label className={choice}><input id="yearly-prices" type="radio" name="prices" className="sr-only" />Yearly</label>
    </fieldset>
  );
}

const byMonth = "group-has-[#yearly-prices:checked]/prices:hidden";
const byYear = "hidden group-has-[#yearly-prices:checked]/prices:block";

/** One thing for people looking at monthly prices, and another for those looking at yearly ones. */
export const ByPeriod = ({ month, year }: { month: ReactNode; year: ReactNode }) => (
  <>
    <span className={cn("block", byMonth)}>{month}</span>
    {offersYearly() && <span className={byYear}>{year}</span>}
  </>
);

export const PlanPrice = ({ plan }: { plan: PaidPlan }) => (
  <ByPeriod month={priceOf({ plan, every: "month" })} year={priceOf({ plan, every: "year" })} />
);

/** What goes under a price: "a month", or "a year, save $37.89". */
export const PlanPeriod = ({ plan }: { plan: PaidPlan }) => {
  const saving = yearlySaving(plan);
  return <ByPeriod month="a month" year={`a year${saving ? `, save ${saving}` : ""}`} />;
};

/** What a salon pays for each bookable team member that Teams doesn't include: "$11.99 a month". */
export const SeatPrice = ({ className }: { className?: string }) => (
  <span className={className}>
    <ByPeriod month={`+ ${seatPriceOf("month")} a month for each extra bookable team member`} year={`+ ${seatPriceOf("year")} a year for each extra bookable team member`} />
  </span>
);
