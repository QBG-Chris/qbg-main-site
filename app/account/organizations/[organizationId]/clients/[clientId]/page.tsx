import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { DashboardBackLink, DashboardSection, PageHeader } from "@/components/business-dashboard/dashboard-ui";
import { dollars, Unavailable } from "@/components/team-workspace/workspace-ui";
import { formatRentalDate, isDashboardId } from "@/lib/booth-rentals";
import { clockTime, type SalonClient } from "@/lib/salon-data";
import { sectionPath } from "@/lib/salon-sections";
import { readTeam } from "@/lib/team-functions";

export const metadata: Metadata = { title: "Client" };

const STATUSES: Record<string, string> = {
  completed: "Completed", cancelled: "Canceled", no_show: "Didn’t show up", confirmed: "Confirmed",
};

export default async function ClientPage({ params }: { params: Promise<{ organizationId: string; clientId: string }> }) {
  const { organizationId, clientId } = await params;
  if (!isDashboardId(clientId)) notFound();
  const loaded = await readTeam<SalonClient>("salon_client", { p_organization_id: organizationId, p_client_id: clientId })
    .catch((error) => (console.error("Unable to load a salon’s client.", error), null));
  const client = loaded?.data;
  return (
    <>
      <DashboardBackLink href={sectionPath(organizationId, "clients")}>Clients</DashboardBackLink>
      {!client ? <Unavailable refusal={loaded?.refusal} organizationId={organizationId} /> : (
        <>
          <PageHeader eyebrow="Client" title={client.name} />
          <div className="mt-7 max-w-3xl space-y-6">
            <DashboardSection id="contact" title="Contact">
              <dl className="grid gap-4 text-sm sm:grid-cols-3">
                {[["Phone", client.phone], ["Email", client.email], ["Stylist", client.stylist]].map(([label, value]) => (
                  <div key={label} className="min-w-0 wrap-anywhere">
                    <dt className="text-muted-foreground">{label}</dt>
                    <dd className="font-medium">{value || "Not on file"}</dd>
                  </div>
                ))}
              </dl>
              {client.is_kept && (
                <p className="mt-4 rounded-lg bg-muted/60 p-3 text-sm">
                  {client.stylist} doesn’t work here any more. This is the salon’s record from when they left.
                </p>
              )}
            </DashboardSection>
            <DashboardSection id="visits" title="Visits" description="Since the stylist started working for the salon. Formulas, notes and photos stay with them.">
              {client.visits?.length ? (
                <ul className="divide-y divide-border text-sm">
                  {client.visits.map((visit) => (
                    <li key={visit.starts} className="flex flex-wrap items-baseline justify-between gap-3 py-3 first:pt-0 last:pb-0">
                      <div className="min-w-0 wrap-anywhere">
                        <p className="font-medium">{formatRentalDate(visit.starts.slice(0, 10))}, {clockTime(visit.starts)}</p>
                        <p className="text-muted-foreground">{[visit.services, STATUSES[visit.status] ?? "Scheduled"].filter(Boolean).join(" · ")}</p>
                      </div>
                      <p className="tabular-nums">{dollars(visit.price ?? 0)}</p>
                    </li>
                  ))}
                </ul>
              ) : <p className="text-sm text-muted-foreground">No visits on record.</p>}
            </DashboardSection>
          </div>
        </>
      )}
    </>
  );
}
