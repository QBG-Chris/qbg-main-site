import type { Metadata } from "next";
import Link from "next/link";
import { ChartNoAxesColumn } from "lucide-react";
import { DashboardSection, EmptyState } from "@/components/business-dashboard/dashboard-ui";
import { dollars, PageFilter, Stats, Unavailable } from "@/components/team-workspace/workspace-ui";
import { formatRent, salonToday, summarizeLocationRent } from "@/lib/booth-rentals";
import { getBusinessDashboardContext, getBusinessDashboardMembership } from "@/lib/business-dashboard";
import { getBusinessLocations, LOCATIONS_PATH } from "@/lib/business-locations";
import { addDays, setupLeft, type Dashboard, type SalonDetails } from "@/lib/salon-data";
import { sectionPath } from "@/lib/salon-sections";
import { readTeam } from "@/lib/team-functions";

export const metadata: Metadata = { title: "Overview" };

const PERIODS = [7, 30, 90];

/** "12% more than the 30 days before" */
function compare(now: number, before: number, days: number) {
  const than = `the ${days} days before`;
  if (before === 0) return `None in ${than}${now === 0 ? " either" : ""}`;
  const change = Math.round(((now - before) / before) * 100);
  return change === 0 ? `Same as ${than}` : `${Math.abs(change)}% ${change > 0 ? "more" : "less"} than ${than}`;
}

/** What booth renters owe, for the one business that has its locations on this site. */
async function boothRent(organizationId: string) {
  const business = await getBusinessDashboardMembership();
  if (business?.organizationId !== organizationId || business.role !== "owner") return null;
  const salons = (await getBusinessLocations(await getBusinessDashboardContext())).filter(({ kind }) => kind === "salon");
  return salons.length ? summarizeLocationRent(salons) : null;
}

export default async function OverviewPage({ params, searchParams }: {
  params: Promise<{ organizationId: string }>; searchParams: Promise<{ days?: string }>;
}) {
  const [{ organizationId }, { days: asked }] = await Promise.all([params, searchParams]);
  const days = PERIODS.find((period) => String(period) === asked) ?? 30;
  const today = salonToday();
  const rentTotals = boothRent(organizationId).catch((error) => (console.error("Unable to load booth rent.", error), null));
  const loaded = await Promise.all([
    readTeam<Dashboard>("salon_dashboard", { p_organization_id: organizationId, p_from: addDays(today, 1 - days), p_to: today }),
    readTeam<SalonDetails>("salon_details", { p_organization_id: organizationId }),
  ]).catch((error) => (console.error("Unable to load a salon’s overview.", error), null));
  const [numbers, details] = [loaded?.[0].data, loaded?.[1].data];
  if (!numbers) return <Unavailable refusal={loaded?.[0].refusal} organizationId={organizationId} />;

  const sales = numbers.services + numbers.retail;
  const left = details ? setupLeft(details) : [];
  const rent = await rentTotals;
  return (
    <div className="mt-7 space-y-6">
      {left.length > 0 && (
        <DashboardSection id="setup" title="Finish setting up">
          <ul className="flex flex-wrap gap-x-5 gap-y-2 text-sm">
            {left.map(({ part, label }) => (
              <li key={part}>
                <Link className="font-medium text-primary hover:underline" href={part === "services" ? sectionPath(organizationId, "services") : `${sectionPath(organizationId, "settings")}#${part}`}>
                  Add {label}
                </Link>
              </li>
            ))}
          </ul>
        </DashboardSection>
      )}
      <PageFilter label="Period" options={PERIODS.map((period) => ({ href: `?days=${period}`, label: `${period} days`, current: period === days }))} />
      <Stats items={[
        { label: "Revenue", value: dollars(sales), detail: compare(sales, numbers.sales_before, days) },
        { label: "Completed visits", value: numbers.visits, detail: compare(numbers.visits, numbers.visits_before, days) },
        { label: "Average visit", value: numbers.visits ? dollars(sales / numbers.visits) : "–", detail: numbers.visits ? `${dollars(numbers.retail)} of it all is retail` : "No completed visits yet" },
        { label: "Today", value: numbers.today, detail: `${numbers.next_week} booked in the next 7 days` },
        { label: "Canceled", value: numbers.canceled, detail: numbers.no_shows ? `${numbers.no_shows === 1 ? "1 client" : `${numbers.no_shows} clients`} didn’t show up` : "Nobody missed a visit" },
        { label: "Online requests", value: numbers.requests, detail: "Waiting for their stylist" },
      ]} />
      {rent && (
        <Link href={LOCATIONS_PATH} className="flex flex-wrap items-center justify-between gap-x-6 gap-y-1 rounded-xl border border-border bg-card p-4 hover:border-primary/45">
          <span className="font-semibold">Booth rent</span>
          <span className="text-sm tabular-nums">
            {formatRent(rent.outstanding_cents)} outstanding
            {rent.overdue_cents > 0 && <span className="font-medium text-destructive"> · {formatRent(rent.overdue_cents)} overdue</span>}
          </span>
        </Link>
      )}
      <DashboardSection id="performance" title="Performance" description="From books that are shared with the salon, before tips, sales tax and refunds.">
        {numbers.people.length ? (
          <ul className="divide-y divide-border text-sm">
            {numbers.people.map((person) => {
              const total = person.services + person.retail;
              const share = sales > 0 ? Math.round((total / sales) * 100) : 0;
              return (
                <li key={person.user_id} className="space-y-2 py-4 first:pt-0 last:pb-0">
                  <div className="flex flex-wrap items-baseline justify-between gap-3">
                    <h3 className="font-semibold wrap-anywhere">{person.name}</h3>
                    <p className="font-semibold tabular-nums">{dollars(total)}</p>
                  </div>
                  <div aria-hidden className="h-1.5 overflow-hidden rounded-full bg-muted">
                    <div className="h-full rounded-full bg-primary" style={{ width: `${share}%` }} />
                  </div>
                  <p className="text-muted-foreground">
                    {person.has_left && "Left the team · "}{person.visits === 1 ? "1 visit" : `${person.visits} visits`} · {share}% of revenue
                  </p>
                </li>
              );
            })}
          </ul>
        ) : (
          <EmptyState Icon={ChartNoAxesColumn} title="Nobody shares their book yet">
            People on commission show up here once they join. Booth renters’ numbers stay private.
          </EmptyState>
        )}
      </DashboardSection>
    </div>
  );
}
