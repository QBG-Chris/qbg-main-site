import Link from "next/link";
import { ArrowUpRight, MapPin, Scissors } from "lucide-react";
import { addLocation } from "@/app/account/dashboard/locations/actions";
import { ActionForm } from "@/components/business-dashboard/action-form";
import { RentMetrics } from "@/components/business-dashboard/dashboard-ui";
import { Editor, LocationFields } from "@/components/business-dashboard/record-fields";
import { Badge } from "@/components/ui/badge";
import { LoadingStatus, Skeleton } from "@/components/ui/skeleton";
import { formatRent, QBG_SALON, summarizeLocationRent, type BusinessLocation } from "@/lib/booth-rentals";
import { locationPath } from "@/lib/business-locations";
import { cn } from "@/lib/utils";

const row = "flex h-full min-w-0 items-start gap-3 rounded-xl border border-border bg-card p-4";

/** The narrow bars are the words that wrap onto a second line on phones. */
function LocationPlaceholder() {
  return (
    <li className={row}>
      <Skeleton className="size-10 shrink-0 rounded-lg" />
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <p className="text-base"><Skeleton className="w-28" /></p>
          <Skeleton className="h-6.5 w-14 rounded-full" />
        </div>
        <p className="mt-1 text-sm"><Skeleton className="w-60" /> <Skeleton className="w-20 sm:hidden" /></p>
        <p className="mt-2 text-sm"><Skeleton className="w-44" /> <Skeleton className="w-14 sm:hidden" /></p>
      </div>
      <ArrowUpRight aria-hidden="true" className="mt-1 size-4 shrink-0 text-primary/40" />
    </li>
  );
}

/** Holds the page's shape until `locations` load. */
export function Locations({ locations }: { locations?: BusinessLocation[] }) {
  const salons = locations?.filter(({ kind }) => kind === "salon") ?? [];
  const hasQbgSalon = !locations || locations.some(({ name }) => name.toLowerCase() === QBG_SALON.name.toLowerCase());

  return (
    <div className="mt-7 space-y-6">
      {!locations && <LoadingStatus>Loading your locations…</LoadingStatus>}
      {locations?.length !== 0 && (
        <ul className="grid gap-3 @3xl:grid-cols-2">
          {!locations ? <LocationPlaceholder /> : locations.map((location) => {
            const Icon = location.kind === "salon" ? Scissors : MapPin;
            return (
              <li key={location.id} className="min-w-0">
                <Link href={locationPath(location.id)}
                  className={cn(row, "transition-colors hover:border-primary/45 hover:bg-accent/50 focus-visible:outline-2 focus-visible:outline-ring")}>
                  <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-secondary text-primary">
                    <Icon aria-hidden="true" className="size-5" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
                      <span className="wrap-anywhere text-base font-semibold">{location.name}</span>
                      <Badge variant="outline">{location.kind === "salon" ? "Salon" : "Location"}</Badge>
                    </span>
                    {location.address && <span className="mt-1 block wrap-anywhere text-sm text-muted-foreground">{location.address}</span>}
                    {location.kind === "salon" && (
                      <span className="mt-2 block text-sm tabular-nums text-muted-foreground">
                        {location.active_renters} active {location.active_renters === 1 ? "renter" : "renters"}
                        {" · "}{formatRent(location.overdue_cents)} overdue
                      </span>
                    )}
                  </span>
                  <ArrowUpRight aria-hidden="true" className="mt-1 size-4 shrink-0 text-primary" />
                </Link>
              </li>
            );
          })}
        </ul>
      )}

      {!hasQbgSalon && (
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-dashed border-primary/35 bg-secondary/45 p-4 sm:p-5">
          <div className="min-w-0">
            <p className="text-base font-semibold">{QBG_SALON.name}</p>
            <p className="mt-1 text-sm text-muted-foreground">{QBG_SALON.address}</p>
          </div>
          <ActionForm action={addLocation.bind(null, true)} submitLabel="Set up QBG Salon" redirected="QBG Salon is set up." />
        </div>
      )}

      <Editor label="Add a location">
        <ActionForm action={addLocation.bind(null, false)} submitLabel="Add location" redirected="Location added."><LocationFields /></ActionForm>
      </Editor>

      {/* One salon has the same figures on its own page. */}
      {salons.length > 1 && (
        <section aria-labelledby="rental-overview-heading">
          <h2 id="rental-overview-heading" className="mb-3 text-lg font-bold tracking-tight">Booth rent across salons</h2>
          <RentMetrics totals={summarizeLocationRent(salons)} />
        </section>
      )}
    </div>
  );
}
