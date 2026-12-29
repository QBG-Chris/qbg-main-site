import type { Metadata } from "next";
import { Stepper, Unavailable } from "@/components/team-workspace/workspace-ui";
import { managesPeople } from "@/lib/organization-roles";
import { requireSection } from "@/lib/organizations";
import { monthDays, monthFrom, type Commission, type PersonSales, type RentAccount } from "@/lib/salon-data";
import { isBoothRenter } from "@/lib/salon-sections";
import { readTeam } from "@/lib/team-functions";
import { CommissionSection, RentSection, SalesSection } from "./sections";

export const metadata: Metadata = { title: "Finances" };

export default async function FinancesPage({ params, searchParams }: {
  params: Promise<{ organizationId: string }>; searchParams: Promise<{ month?: string }>;
}) {
  const [{ organizationId }, query] = await Promise.all([params, searchParams]);
  const { place } = await requireSection(organizationId, "finances");
  const manages = managesPeople(place.role);
  const month = monthDays(monthFrom(query.month));
  const period = { p_organization_id: organizationId, p_from: month.first, p_to: month.last };
  // Everyone's for the people who run the salon. Otherwise someone's own commission, or their own rent.
  const loaded = await Promise.all([
    manages ? readTeam<PersonSales[]>("team_sales", period) : null,
    manages || !isBoothRenter(place) ? readTeam<Commission[]>("salon_commissions", period) : null,
    manages || isBoothRenter(place) ? readTeam<RentAccount[]>("salon_rent", { p_organization_id: organizationId }) : null,
  ]).catch((error) => (console.error("Unable to load a salon’s finances.", error), null));
  if (!loaded) return <Unavailable />;
  const [sales, commissions, rent] = loaded;
  const refusal = loaded.find((part) => part?.refusal)?.refusal;
  if (refusal && !rent?.data) return <Unavailable refusal={refusal} organizationId={organizationId} />;
  const isOwner = place.role === "owner";
  return (
    <div className="mt-7 max-w-3xl space-y-6">
      {(sales || commissions) && (
        <Stepper label={month.label} unit="month" previous={`?month=${month.previous}`} next={month.next && `?month=${month.next}`} />
      )}
      {refusal && <Unavailable refusal={refusal} organizationId={organizationId} />}
      {sales?.data && <SalesSection sales={sales.data} />}
      {commissions?.data && <CommissionSection {...{ organizationId, manages, isOwner }} people={commissions.data} />}
      {rent?.data && <RentSection {...{ organizationId, manages, isOwner }} accounts={rent.data} />}
    </div>
  );
}
