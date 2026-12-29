import type { Metadata } from "next";
import { CalendarDays } from "lucide-react";
import { DashboardSection, EmptyState } from "@/components/business-dashboard/dashboard-ui";
import { dollars, PageFilter, Stepper, Unavailable } from "@/components/team-workspace/workspace-ui";
import { isRentalDate, salonToday } from "@/lib/booth-rentals";
import { addDays, clockTime, type CalendarPerson } from "@/lib/salon-data";
import { readTeam } from "@/lib/team-functions";

export const metadata: Metadata = { title: "Calendar" };

const title = new Intl.DateTimeFormat("en-US", { weekday: "short", month: "short", day: "numeric", year: "numeric", timeZone: "UTC" });

function entryLabel({ kind, client, services }: CalendarPerson["entries"][number]) {
  if (kind === "appointment") return [client || "Unknown client", services].filter(Boolean).join(" · ");
  if (kind === "request") return `${client || "Someone"} asked for this time online`;
  return kind === "block" ? "Blocked time" : "Busy";
}

export default async function CalendarPage({ params, searchParams }: {
  params: Promise<{ organizationId: string }>; searchParams: Promise<{ day?: string; person?: string }>;
}) {
  const [{ organizationId }, query] = await Promise.all([params, searchParams]);
  const today = salonToday();
  const day = query.day && isRentalDate(query.day) ? query.day : today;
  const loaded = await readTeam<CalendarPerson[]>("team_schedule", { p_organization_id: organizationId, p_from: day, p_to: day })
    .catch((error) => (console.error("Unable to load a salon’s calendar.", error), null));
  if (!loaded?.data) return <Unavailable refusal={loaded?.refusal} organizationId={organizationId} />;
  const people = loaded.data;
  const only = people.find(({ user_id }) => user_id === query.person);
  const link = (to: string, person = only?.user_id) => `?${new URLSearchParams({ day: to, ...(person && { person }) })}`;
  // Monday is 0 in the database.
  const weekday = (new Date(`${day}T00:00:00Z`).getUTCDay() + 6) % 7;
  return (
    <div className="mt-7 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <Stepper label={title.format(new Date(`${day}T00:00:00Z`))} unit="day" previous={link(addDays(day, -1))} next={link(addDays(day, 1))} />
        {day !== today && <PageFilter label="Day" options={[{ href: link(today), label: "Today", current: false }]} />}
      </div>
      {people.length > 1 && (
        <PageFilter label="Person" options={[
          { href: link(day, ""), label: "Everyone", current: !only },
          ...people.map(({ user_id, name }) => ({ href: link(day, user_id), label: name, current: user_id === only?.user_id })),
        ]} />
      )}
      {people.length ? (
        <div className={only ? "" : "grid items-start gap-6 @3xl:grid-cols-2"}>
          {(only ? [only] : people).map((person) => {
            const hours = person.hours.find((one) => one.day === weekday);
            return (
              <DashboardSection
                key={person.user_id} id={`person-${person.user_id}`} title={person.name}
                description={hours ? `Open ${clockTime(hours.opens)} – ${clockTime(hours.closes)}` : person.hours.length ? "Off this day" : undefined}
              >
                {person.entries.length ? (
                  <ul className="divide-y divide-border text-sm">
                    {person.entries.map((entry, index) => (
                      <li key={index} className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 py-3 first:pt-0 last:pb-0">
                        <div className="min-w-0 wrap-anywhere">
                          <p className="font-medium tabular-nums">{clockTime(entry.starts)} – {clockTime(entry.ends)}</p>
                          <p className="text-muted-foreground">{entryLabel(entry)}{entry.status === "completed" && " · Completed"}</p>
                        </div>
                        {entry.kind === "appointment" && entry.price != null && <p className="tabular-nums">{dollars(entry.price)}</p>}
                      </li>
                    ))}
                  </ul>
                ) : <p className="text-sm text-muted-foreground">Nothing booked.</p>}
              </DashboardSection>
            );
          })}
        </div>
      ) : (
        <EmptyState Icon={CalendarDays} title="No one’s calendar is here yet">Stylists show up here once they join the team.</EmptyState>
      )}
      <p className="text-sm text-muted-foreground">Book, move and cancel appointments in the BlendIQ app. Booth renters only show when they’re busy.</p>
    </div>
  );
}
