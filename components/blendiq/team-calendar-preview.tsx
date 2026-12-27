import { cn } from "@/lib/utils";

const hours = ["9 AM", "10 AM", "11 AM", "12 PM", "1 PM"];
const hourHeight = 82;
const booked = "border-(--app-accent) bg-(--app-selected)";
const completed = "border-(--app-success) bg-(--app-success-soft)";
const busy = "border-(--app-muted) bg-(--app-idle)";

type Visit = { start: number; hours: number; client: string; when: string; service?: string; tone: string };

const team: { name: string; note: string; visits: Visit[] }[] = [
  { name: "You", note: "1 booked", visits: [{ start: 11, hours: 1.5, client: "Priya Shah", when: "11:00 AM – 12:30 PM", service: "Root touch-up", tone: booked }] },
  {
    name: "Sam Ortiz",
    note: "3 booked",
    visits: [
      { start: 9, hours: 1, client: "Maya Rivera", when: "9:00 – 10:00 AM", service: "Haircut", tone: completed },
      { start: 10.25, hours: 1.75, client: "Alexandra Cole", when: "10:15 AM – 12:00 PM", service: "Balayage, Gloss", tone: booked },
      { start: 12.5, hours: 1.25, client: "Jo Park", when: "12:30 – 1:45 PM", service: "Blowout", tone: booked },
    ],
  },
  { name: "Rae Sutton", note: "1 booked", visits: [{ start: 12, hours: 2, client: "Uma Nair", when: "12:00 – 2:00 PM", service: "Color correction", tone: booked }] },
  {
    name: "Bea Lind",
    note: "Busy times only",
    visits: [
      { start: 9.5, hours: 2.5, client: "Busy", when: "9:30 AM – 12:00 PM", tone: busy },
      { start: 13, hours: 1, client: "Busy", when: "1:00 – 2:00 PM", tone: busy },
    ],
  },
];

/** The app's Team calendar, as an owner sees it. Bea rents a booth, so only busy times show. */
export default function TeamCalendarPreview() {
  return (
    <div data-snow="card" className="blendiq-app overflow-hidden rounded-2xl border border-(--app-border) text-[13px] leading-[1.4]">
      <div
        role="region"
        aria-label="Team calendar example"
        tabIndex={0}
        className="overflow-x-auto bg-(--app-card) focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring"
      >
        <div className="relative min-w-[54rem]">
          <div aria-hidden="true" className="absolute inset-x-0 top-18.5">
            {hours.map((hour, index) => (
              <p
                key={hour}
                className="absolute inset-x-0 border-t border-(--app-border)/70 pt-1.5 pl-3.5 font-semibold text-(--app-muted) first:border-t-0"
                style={{ top: index * hourHeight + 8 }}
              >
                {hour}
              </p>
            ))}
          </div>
          <div className="relative grid grid-cols-4 pl-20">
            {team.map(({ name, note, visits }) => (
              <div key={name} className="border-l border-(--app-border)">
                <div className="flex h-18.5 items-center gap-3 border-b border-(--app-border) bg-(--app-card) px-4">
                  <span aria-hidden="true" className="grid size-10 shrink-0 place-items-center rounded-full bg-(--app-selected) text-[15px] font-bold text-(--app-on-selected)">
                    {name === "You" ? "J" : name[0]}
                  </span>
                  <div>
                    <p className="text-base font-bold">{name}</p>
                    <p className="text-(--app-muted)">{note}</p>
                  </div>
                </div>
                <div className="relative" style={{ height: hours.length * hourHeight + 12 }}>
                  {visits.map(({ start, hours: length, client, when, service, tone }) => (
                    <div
                      key={when}
                      className={cn("absolute inset-x-2 overflow-hidden rounded-[6px] border-l-4 px-3 py-2", tone)}
                      style={{ top: (start - 9) * hourHeight + 8, height: length * hourHeight - 4 }}
                    >
                      <p className="text-sm font-bold">{client}</p>
                      <p className="text-(--app-muted)">{when}</p>
                      <p className="text-(--app-muted)">{service}</p>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
