import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { DashboardBackLink, PageHeader } from "@/components/business-dashboard/dashboard-ui";
import { RentLedger } from "@/components/business-dashboard/rent-ledger";
import { RentalContracts } from "@/components/business-dashboard/rental-contracts";
import { dollars, Stats } from "@/components/team-workspace/workspace-ui";
import { Badge } from "@/components/ui/badge";
import {
  formatRent, formatRentalDate, isDashboardId, isRunning, RENT_SCHEDULES, salonToday,
} from "@/lib/booth-rentals";
import { getRenterRecords, requireBoothRenter } from "@/lib/business-locations";
import { canChangePerson, managesPeople } from "@/lib/organization-roles";
import { getTeamPlan, organizationPath, requireOrganizationMember } from "@/lib/organizations";
import { monthDays, monthFrom, type Commission, type RentAccount } from "@/lib/salon-data";
import { isBoothRenter } from "@/lib/salon-sections";
import { rentCollection } from "@/lib/salon/rent";
import { getTeamDirectory } from "@/lib/team-directory";
import { readTeam } from "@/lib/team-functions";
import { hasLeft, personLabel, type BoothRecord } from "@/lib/team-people";
import { CommissionSection, RentSection } from "../../finances/sections";
import { BlendIQSection, BoothSection, PortalNotice, RemoveSection, SetUpBooth } from "./sections";

export const metadata: Metadata = { title: "Team member" };

/** A renter's contracts and rent. Opening the booth checks again that this is the owner. */
async function getRental(booth: BoothRecord) {
  const context = await requireBoothRenter(booth.location_id, booth.id);
  const [records, collection] = await Promise.all([
    getRenterRecords(context),
    rentCollection(booth.id).catch((error) => {
      console.error("Unable to load the renter’s billing.", error);
      return undefined;
    }),
  ]);
  return { ...records, collection, locationId: context.location.id };
}

/** One person's row from a list that the salon's finances are made of, or null when it can't be shown. */
async function getOwn<T extends { user_id: string }>(name: string, args: Record<string, unknown>, userId: string) {
  const loaded = await readTeam<T[]>(name, args).catch((error) => (console.error(`Unable to load ${name} for one person.`, error), null));
  return loaded?.data?.find(({ user_id }) => user_id === userId) ?? null;
}

export default async function TeamMemberPage({ params }: { params: Promise<{ organizationId: string; userId: string }> }) {
  const { organizationId, userId } = await params;
  const { user, place } = await requireOrganizationMember(organizationId);
  if (!managesPeople(place.role) || !isDashboardId(userId)) notFound();
  const [{ people, handover, locations }, plan] = await Promise.all([getTeamDirectory(organizationId), getTeamPlan(organizationId)]);
  const person = people.find(({ user_id }) => user_id === userId);
  if (!person) notFound();

  const { member, account, booth, name, email, phone } = person;
  const isOwner = place.role === "owner";
  const isViewer = userId === user.id;
  const today = salonToday();
  const month = monthDays(monthFrom(undefined));
  const rents = Boolean(member && isBoothRenter(member));
  const [rental, commission, ownRent] = await Promise.all([
    booth && getRental(booth),
    member?.employment_type === "commission" && member.role !== "front_desk"
      ? getOwn<Commission>("salon_commissions", { p_organization_id: organizationId, p_from: month.first, p_to: month.last }, userId) : null,
    // Other salons keep track of rent by hand.
    rents && !locations ? getOwn<RentAccount>("salon_rent", { p_organization_id: organizationId }, userId) : null,
  ]);
  const running = rental?.contracts.find((contract) => isRunning(contract, today));
  const location = locations?.find(({ id }) => id === (booth?.location_id ?? account?.location_id));
  const shared = { organizationId, person, plan, viewer: { userId: user.id, role: place.role }, isRenting: Boolean(running) };

  return (
    <>
      <DashboardBackLink href={organizationPath(organizationId)}>Team</DashboardBackLink>
      <PageHeader
        eyebrow="Team member"
        title={<>{name}{isViewer && <span className="font-normal text-muted-foreground"> (you)</span>}</>}
        badge={<Badge variant={member?.role === "owner" ? "default" : member ? "secondary" : "outline"}>{hasLeft(person) ? "Past renter" : personLabel(person)}</Badge>}
      >
        <p className="mt-2 wrap-anywhere text-muted-foreground">{[email, phone].filter(Boolean).join(" · ")}</p>
      </PageHeader>

      <div className="mt-7 space-y-6">
        <PortalNotice {...shared} />
        {booth && (
          <Stats items={[
            {
              label: "Outstanding rent", value: formatRent(booth.outstanding_cents),
              detail: booth.overdue_cents ? <span className="font-medium text-destructive">{formatRent(booth.overdue_cents)} overdue</span> : "Nothing overdue",
            },
            running
              ? {
                  label: "Rent", value: formatRent(running.amount_cents),
                  detail: `${RENT_SCHEDULES[running.cadence].label}, ${running.starts_on > today ? `from ${formatRentalDate(running.starts_on)}` : running.ends_on ? `until ${formatRentalDate(running.ends_on)}` : "open-ended"}`,
                }
              : { label: "Rent", value: "No contract", detail: hasLeft(person) ? "It ended before they left" : "Add one below for them to sign" },
            { label: "Booth", value: booth.booth || "Unassigned", detail: location?.name },
          ]} />
        )}
        {commission && (
          <Stats items={[
            { label: `Sales in ${month.label}`, value: dollars(commission.services + commission.retail), detail: `${dollars(commission.services)} services, ${dollars(commission.retail)} retail` },
            {
              label: `Commission in ${month.label}`, value: dollars(commission.service_share + commission.retail_share),
              detail: commission.rate ? "So far, at the rate below" : "Set a rate below",
            },
          ]} />
        )}

        {rental && booth && (
          <div className="grid gap-6 @4xl:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)]">
            <RentLedger
              locationId={rental.locationId} renterId={booth.id} invoices={rental.invoices} collection={rental.collection} today={today}
              billable={Boolean(running && running.starts_on <= today)}
            />
            <RentalContracts locationId={rental.locationId} renterId={booth.id} contracts={rental.contracts} attachedPdfs={rental.attachedPdfs} today={today} />
          </div>
        )}
        <div className="max-w-3xl space-y-6">
          {booth && <BoothSection person={person} booth={booth} location={location} />}
          {locations && rents && !account && <SetUpBooth organizationId={organizationId} person={person} locations={locations} />}
          {!isOwner && account?.renter_id && (
            <p className="text-sm text-muted-foreground">
              {[location && `They rent a booth at ${location.name}.`, "The owner looks after contracts and rent."].filter(Boolean).join(" ")}
            </p>
          )}
          {commission && <CommissionSection people={[commission]} organizationId={organizationId} manages isOwner={isOwner} isAlone />}
          {ownRent && <RentSection accounts={[ownRent]} organizationId={organizationId} manages isOwner={isOwner} isAlone />}
          {!hasLeft(person) && <BlendIQSection {...shared} place={place} handover={handover} isRentingSalon={Boolean(locations)} />}
          {!isViewer && !hasLeft(person) && (!member || canChangePerson(place.role, member.role)) && <RemoveSection {...shared} />}
        </div>
      </div>
    </>
  );
}
