"use client";

import { useState } from "react";
import { Plus, User, Users } from "lucide-react";
import { cn } from "@/lib/utils";
import { appPanelClass, appVisitClass, appVisitTones } from "./app-ui";

const hours = ["9 AM", "10 AM", "11 AM", "12 PM", "1 PM"];
const nextHours = [...hours.slice(1), "2 PM"];
const firstHour = 9;
const hourHeight = 82;
const { booked, done: completed, busy } = appVisitTones;

type Visit = { start: number; hours: number; client: string; when: string; service?: string; tone: string };
type Person = { name: string; isPrivate?: boolean; visits: Visit[] };

const team: Person[] = [
  {
    name: "You",
    visits: [
      { start: 9, hours: 1, client: "Eli Ward", when: "9:00 – 10:00 AM", service: "Haircut", tone: completed },
      { start: 11, hours: 1.5, client: "Priya Shah", when: "11:00 AM – 12:30 PM", service: "Root touch-up", tone: booked },
    ],
  },
  {
    name: "Sam Ortiz",
    visits: [
      { start: 9, hours: 1, client: "Maya Rivera", when: "9:00 – 10:00 AM", service: "Haircut", tone: completed },
      { start: 10.25, hours: 1.75, client: "Alexandra Cole", when: "10:15 AM – 12:00 PM", service: "Balayage, Gloss", tone: booked },
      { start: 12.5, hours: 1.25, client: "Jo Park", when: "12:30 – 1:45 PM", service: "Blowout", tone: booked },
    ],
  },
  { name: "Rae Sutton", visits: [{ start: 12, hours: 2, client: "Uma Nair", when: "12:00 – 2:00 PM", service: "Color correction", tone: booked }] },
  {
    name: "Bea Lind",
    isPrivate: true,
    visits: [
      { start: 9.5, hours: 2.5, client: "Busy", when: "9:30 AM – 12:00 PM", tone: busy },
      { start: 13, hours: 1, client: "Busy", when: "1:00 – 2:00 PM", tone: busy },
    ],
  },
];

/** People to book, as many as there are open hours. */
const clients = [
  { client: "Nia Brooks", service: "Gloss" }, { client: "Theo Lane", service: "Haircut" },
  { client: "Ivy Chen", service: "Blowout" }, { client: "Omar Reyes", service: "Haircut" },
  { client: "Zoe Hart", service: "Bang trim" },
];
type Booking = (typeof clients)[number] & { name: string; hour: number };

/** An hour from there, such as "11:00 AM – 12:00 PM". Both halves of the day are only said when they differ. */
function rangeOf(index: number) {
  const [[start, half], [end, endHalf]] = [hours[index].split(" "), nextHours[index].split(" ")];
  return `${start}:00${half === endHalf ? "" : ` ${half}`} – ${end}:00 ${endHalf}`;
}

/** The hours to offer a +. Nobody else can book in a private book. */
const openHours = ({ isPrivate, visits }: Person) =>
  isPrivate ? [] : hours.map((_, index) => firstHour + index).filter((hour) =>
    visits.every((visit) => hour + 1 <= visit.start || hour >= visit.start + visit.hours));

const place = (start: number, length: number) => ({ top: (start - firstHour) * hourHeight + 8, height: length * hourHeight - 4 });

const views = [
  {
    label: "Just you", icon: User,
    text: "Your book is all yours. See your day at a glance, fill the gaps, and let clients request a time online. It’s free for as long as you like.",
  },
  {
    label: "Whole salon", icon: Users,
    text: "With Teams, the front desk books for your stylists from one calendar. Owners and managers see sales, and booth renters only show when they’re busy.",
  },
];
const help = "Press a + to book someone. Press their visit to cancel it.";

/**
 * One stylist's book, or the app's Team calendar as an owner sees it. Bea rents a booth, so only
 * busy times show. It opens on the whole salon, where its card leaves off.
 */
export default function TeamCalendarPreview() {
  const [isSalon, setIsSalon] = useState(true);
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [news, setNews] = useState(help);

  function toggle(name: string, hour: number) {
    const existing = bookings.find((booking) => booking.name === name && booking.hour === hour);
    if (existing) {
      setBookings(bookings.filter((booking) => booking !== existing));
      setNews(`${existing.client}’s visit is canceled.`);
      return;
    }
    const next = clients.find(({ client }) => bookings.every((booking) => booking.client !== client)) ?? clients[0];
    setBookings([...bookings, { ...next, name, hour }]);
    setNews(`${next.client} is booked with ${name === "You" ? "you" : name} at ${hours[hour - firstHour]}.`);
  }

  return (
    <>
      <div className="mb-9 flex flex-wrap items-end justify-between gap-x-16 gap-y-6">
        <div>
          <h3 className="blendiq-demo-heading">Just you, or the whole salon</h3>
          {/* Both take up room, so the calendar stays where it is when the words change. */}
          <div className="mt-4 grid max-w-xl text-lg leading-8 text-pretty text-muted-foreground">
            {views.map(({ label, text }, index) => (
              <p key={label} className={cn("col-start-1 row-start-1", isSalon !== (index === 1) && "invisible")}>{text}</p>
            ))}
          </div>
        </div>
        <div role="group" aria-label="Whose calendar" className="relative grid grid-cols-2 rounded-full border border-border bg-background p-1">
          <span
            aria-hidden="true"
            className={cn("absolute inset-y-1 left-1 w-[calc(50%-0.25rem)] rounded-full bg-foreground transition-[translate] duration-300", isSalon && "translate-x-full")}
          />
          {views.map(({ label, icon: Icon }, index) => {
            const isChosen = isSalon === (index === 1);
            return (
              <button
                key={label}
                type="button"
                aria-pressed={isChosen}
                onClick={() => { setIsSalon(index === 1); setNews(help); }}
                className={cn(
                  "relative flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-full px-4 text-sm font-semibold whitespace-nowrap transition-colors duration-300 sm:px-5",
                  isChosen ? "text-background" : "text-muted-foreground hover:text-foreground",
                )}
              >
                <Icon aria-hidden="true" className="size-4" />
                {label}
              </button>
            );
          })}
        </div>
      </div>

      <div className={cn(appPanelClass, "overflow-hidden text-xs")}>
        <div
          role="region"
          aria-label={isSalon ? "Team calendar example" : "Appointment book example"}
          tabIndex={0}
          className="overflow-x-auto bg-(--app-card) focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring"
        >
          <div className={cn("relative transition-[min-width] duration-500", isSalon ? "min-w-[54rem]" : "min-w-0")}>
            <div aria-hidden="true" className="absolute inset-x-0 top-14">
              {hours.map((hour, index) => (
                <div key={hour} className="absolute right-0 left-20 border-t border-(--app-border)" style={{ top: index * hourHeight + 8 }}>
                  <p className="absolute right-full -translate-y-1/2 pr-2 font-semibold whitespace-nowrap text-(--app-muted)">{hour.replace(" ", ":00 ")}</p>
                  <div className="border-t border-(--app-border)/45" style={{ marginTop: hourHeight / 2 - 1 }} />
                </div>
              ))}
            </div>
            <div className={cn("relative grid pl-20 transition-[grid-template-columns] duration-500", isSalon ? "grid-cols-[1fr_1fr_1fr_1fr]" : "grid-cols-[1fr_0fr_0fr_0fr]")}>
              {team.map((person) => (
                <PersonColumn
                  key={person.name}
                  person={person}
                  isHidden={!isSalon && person.name !== "You"}
                  bookings={bookings.filter(({ name }) => name === person.name)}
                  onToggle={(hour) => toggle(person.name, hour)}
                />
              ))}
            </div>
          </div>
        </div>
      </div>
      <p role="status" className="mt-5 text-muted-foreground">{news}</p>
    </>
  );
}

function PersonColumn({ person, isHidden, bookings, onToggle }: {
  person: Person;
  isHidden: boolean;
  bookings: Booking[];
  onToggle: (hour: number) => void;
}) {
  const { name, isPrivate, visits } = person;
  return (
    <div
      inert={isHidden}
      className={cn("min-w-0 overflow-hidden border-(--app-border) transition-opacity duration-300", isHidden ? "opacity-0" : "border-l")}
    >
      <div className="flex h-14 items-center gap-2 border-b border-(--app-border) bg-(--app-card) px-2.5">
        <span aria-hidden="true" className="grid size-7 shrink-0 place-items-center rounded-full bg-(--app-selected) font-semibold text-(--app-on-selected)">
          {name === "You" ? "J" : name[0]}
        </span>
        <div>
          <p className="text-sm leading-tight font-semibold">{name}</p>
          <p className="font-semibold text-(--app-muted)">{isPrivate ? "Busy times only" : `${visits.length + bookings.length} booked`}</p>
        </div>
      </div>
      <div className="relative" style={{ height: hours.length * hourHeight + 12 }}>
        {visits.map(({ start, hours: length, client, when, service, tone }) => (
          <div
            key={when}
            className={cn(appVisitClass, tone, "absolute inset-x-1 py-1.5 pr-2 pl-3")}
            style={place(start, length)}
          >
            <p className="text-sm font-bold">{client}</p>
            <p className="text-(--app-muted)">{when}</p>
            <p className="text-(--app-muted)">{service}</p>
          </div>
        ))}
        {/* An open hour and the visit booked in it are one button, so keyboard users keep their place. */}
        {openHours(person).map((hour) => {
          const booking = bookings.find((candidate) => candidate.hour === hour);
          const start = hours[hour - firstHour];
          return (
            <button
              key={hour}
              type="button"
              aria-label={booking ? `Cancel ${booking.client}, ${start} with ${name}` : `Book ${name} at ${start}`}
              onClick={() => onToggle(hour)}
              className={cn(
                "absolute inset-x-1 cursor-pointer rounded-[10px]",
                booking
                  ? cn(appVisitClass, "flex flex-col py-1.5 pr-2 pl-3 text-left ease-pop motion-safe:animate-in motion-safe:duration-300 motion-safe:fade-in motion-safe:zoom-in-75", booked)
                  : "grid place-items-center border border-dashed border-(--app-border) text-(--app-muted) transition-colors hover:border-(--app-accent) hover:bg-(--app-selected) hover:text-(--app-on-selected)",
              )}
              style={place(hour, 1)}
            >
              {booking ? (
                <>
                  <span className="block text-sm font-bold">{booking.client}</span>
                  <span className="block text-(--app-muted)">{rangeOf(hour - firstHour)}</span>
                  <span className="block text-(--app-muted)">{booking.service}</span>
                </>
              ) : <Plus aria-hidden="true" className="size-5" />}
            </button>
          );
        })}
      </div>
    </div>
  );
}
