import Link from "next/link";
import { ArrowUpRight, UserRoundPlus } from "lucide-react";
import { DashboardSection, EmptyState, RecordStatus, RentMetrics } from "@/components/business-dashboard/dashboard-ui";
import { Button } from "@/components/ui/button";
import { LoadingStatus, Skeleton } from "@/components/ui/skeleton";
import { formatRent, type BoothRenter, type BusinessLocation } from "@/lib/booth-rentals";
import { cn, formatRole } from "@/lib/utils";

const row =
  "grid grid-cols-[minmax(0,1fr)_auto] items-start gap-x-3 gap-y-2 rounded-lg px-1 py-3.5 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto] sm:items-center sm:px-3";
const balance = "col-start-1 flex flex-wrap items-center gap-2 sm:col-start-2";
const arrow = "col-start-2 row-start-1 mt-1 size-4 shrink-0 sm:col-start-3 sm:mt-0";

/** `href` is the renter's own page, under Team. */
export type LocationRenter = BoothRenter & { href: string };

function RenterRow({ renter }: { renter: LocationRenter }) {
  return (
    <li>
      <Link href={renter.href}
        className={cn(row, "transition-colors focus-visible:outline-2 focus-visible:outline-ring hover:bg-accent/60")}>
        <span>
          <span className="block wrap-anywhere font-semibold">{renter.name}</span>
          <span className="mt-0.5 block wrap-anywhere text-xs text-muted-foreground">
            {renter.booth || "Booth unassigned"}
          </span>
        </span>
        <span className={balance}>
          <RecordStatus status={formatRole(renter.status)} />
          <span className={cn("tabular-nums", renter.overdue_cents ? "font-medium text-destructive" : "text-muted-foreground")}>
            {formatRent(renter.outstanding_cents)} outstanding
          </span>
        </span>
        <ArrowUpRight className={cn(arrow, "text-primary")} aria-hidden="true" />
      </Link>
    </li>
  );
}

function RenterPlaceholder() {
  return (
    <li>
      <div className={row}>
        <span>
          <span className="block"><Skeleton className="w-36" /></span>
          <span className="mt-0.5 block text-xs"><Skeleton className="w-20" /></span>
        </span>
        <span className={balance}>
          <Skeleton className="h-6.5 w-16 rounded-full" />
          <Skeleton className="w-32" />
        </span>
        <ArrowUpRight className={cn(arrow, "text-primary/40")} aria-hidden="true" />
      </div>
    </li>
  );
}

/** Holds the section's shape until the location and its renters load. `teamHref` is where they're added. */
export function BoothRenters({ location, renters, teamHref = "/account" }: { location?: BusinessLocation; renters?: LocationRenter[]; teamHref?: string }) {
  const add = (
    <Button asChild>
      <Link href={location ? `${teamHref}?rents=${location.id}` : teamHref}>Add a booth renter</Link>
    </Button>
  );
  return (
    <>
      {!renters && <LoadingStatus>Loading this location…</LoadingStatus>}
      <section aria-labelledby="booth-overview-heading">
        <h2 id="booth-overview-heading" className="mb-3 text-lg font-bold tracking-tight">Booth rental overview</h2>
        <RentMetrics totals={location} />
      </section>
      <DashboardSection id="booth-renters" title="Booth renters"
        description="Open someone for their contract, rent and place on the team.">
        {renters?.length === 0 ? (
          <EmptyState Icon={UserRoundPlus} title="No booth renters yet" action={add}>
            Each renter appears here with their booth, status and balance.
          </EmptyState>
        ) : (
          <>
            {add}
            <ul className="mt-4 divide-y divide-border">
              {renters
                ? renters.map((renter) => <RenterRow key={renter.id} renter={renter} />)
                : [1, 2, 3].map((placeholder) => <RenterPlaceholder key={placeholder} />)}
            </ul>
          </>
        )}
      </DashboardSection>
    </>
  );
}
