import type { Metadata } from "next";
import Link from "next/link";
import { ChevronRight, Search, Users } from "lucide-react";
import { DashboardSection, EmptyState } from "@/components/business-dashboard/dashboard-ui";
import { PageFilter, Unavailable } from "@/components/team-workspace/workspace-ui";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { SalonClient } from "@/lib/salon-data";
import { sectionPath } from "@/lib/salon-sections";
import { readTeam } from "@/lib/team-functions";

export const metadata: Metadata = { title: "Clients" };

/** How many the database answers at a time. */
const PAGE = 50;

export default async function ClientsPage({ params, searchParams }: {
  params: Promise<{ organizationId: string }>; searchParams: Promise<{ q?: string; page?: string }>;
}) {
  const [{ organizationId }, query] = await Promise.all([params, searchParams]);
  const search = typeof query.q === "string" ? query.q.trim().slice(0, 100) : "";
  const page = Math.max(1, Math.min(10000, Number.parseInt(query.page ?? "1", 10) || 1));
  const loaded = await readTeam<{ total: number; clients: SalonClient[] }>("salon_clients", {
    p_organization_id: organizationId, p_query: search, p_offset: (page - 1) * PAGE,
  }).catch((error) => (console.error("Unable to load a salon’s clients.", error), null));
  if (!loaded?.data) return <Unavailable refusal={loaded?.refusal} organizationId={organizationId} />;
  const { total, clients } = loaded.data;
  const pages = Math.ceil(total / PAGE);
  const link = (to: number) => `?${new URLSearchParams({ ...(search && { q: search }), page: String(to) })}`;
  return (
    <div className="mt-7 max-w-3xl space-y-6">
      <form role="search" className="flex gap-2">
        <Input type="search" name="q" defaultValue={search} placeholder="Search by name or phone" aria-label="Search clients" maxLength={100} />
        <Button type="submit" className="h-11"><Search aria-hidden /> Search</Button>
      </form>
      <DashboardSection
        id="clients" title={total === 1 ? "1 client" : `${total} clients`}
        description="Clients of people on commission, from their first visit after joining, and the ones the salon kept from people who left."
      >
        {clients.length ? (
          <ul className="divide-y divide-border text-sm">
            {clients.map((client) => (
              <li key={client.client_id}>
                <Link href={`${sectionPath(organizationId, "clients")}/${client.client_id}`} className="flex min-h-14 items-center justify-between gap-3 py-2.5 hover:text-primary">
                  <span className="min-w-0 wrap-anywhere">
                    <span className="block font-semibold">{client.name}</span>
                    <span className="text-muted-foreground">
                      {client.is_kept ? `${client.stylist}, who left` : client.stylist}{client.phone && ` · ${client.phone}`}
                    </span>
                  </span>
                  <ChevronRight className="size-4 shrink-0 text-muted-foreground" aria-hidden />
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          <EmptyState Icon={Users} title={search ? "Nobody found" : "No clients yet"}>
            {search ? "Try part of a name, or the last digits of a number." : "Booth renters’ clients are their own, and never show up here."}
          </EmptyState>
        )}
      </DashboardSection>
      {pages > 1 && (
        <div className="flex flex-wrap items-center gap-3 text-sm">
          <PageFilter label="Pages" options={[
            ...(page > 1 ? [{ href: link(page - 1), label: "Previous", current: false }] : []),
            ...(page < pages ? [{ href: link(page + 1), label: "Next", current: false }] : []),
          ]} />
          <p className="text-muted-foreground">Page {page} of {pages}</p>
        </div>
      )}
    </div>
  );
}
