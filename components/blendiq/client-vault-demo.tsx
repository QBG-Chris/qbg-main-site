"use client";

import { useId, useRef, useState, type CSSProperties, type FormEvent, type ReactNode } from "react";
import {
  Cake, FlaskConical, History, Image as ImageIcon, ListFilter, NotebookPen, Package, Phone, RotateCcw, Scissors, Search,
  TriangleAlert, UserX, type LucideIcon,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { AppAvatar, appButtonClass } from "./app-ui";
import { productOf } from "./backbar-stock";
import BeforeAfter from "./before-after";
import { BoxFront, boxInsideClass, PaperCard } from "./client-box";
import { clients, isPatchTestOld, lastSeen, risks, today, type Client, type Note, type Risk, type Service } from "./client-cards";
import { dollars } from "./finance-month";

const openingClient = clients.find(({ name }) => name === "Dana Kowalski")!;
const help = "Pull a card out of the box, or type a name to find it.";
const firstNameOf = ({ name }: Client) => name.split(" ")[0];
const initialsOf = ({ name }: Client) => name.split(" ").map(([letter]) => letter).join("");

const shortDay = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", timeZone: "UTC" });
const fullDay = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" });
const dayOf = (date: string) => (date === today ? "Today" : shortDay.format(Date.parse(date)));

/** The part of each card that shows behind the next one, and how far a card that's put away drops, in rem. */
const [cardGap, boxDepth] = [2.375, 6];
const riskColors: Record<Risk, string> = { "Low risk": "", "Moderate risk": "bg-amber-400", "High risk": "bg-red-500" };
const riskTextColors: Record<Risk, string> = { "Low risk": "", "Moderate risk": "text-(--app-warning)", "High risk": "text-(--status-error-ink)" };

/** A box of client cards to look through. The one that's pulled opens as that client's profile in the app. */
export default function ClientVaultDemo() {
  const [client, setClient] = useState(openingClient);
  const [query, setQuery] = useState("");
  const [risk, setRisk] = useState<Risk>();
  const [isFiltering, setIsFiltering] = useState(false);
  const [added, setAdded] = useState<Record<string, Note[]>>({});
  const [news, setNews] = useState(help);
  const profile = useRef<HTMLDivElement>(null);
  const filtersId = useId();

  const found = clients.filter((other) =>
    other.name.toLowerCase().includes(query.trim().toLowerCase()) && (!risk || lastSeen(other).risk === risk));

  function pull(next: Client) {
    setClient(next);
    setNews(`${firstNameOf(next)}’s card is out. Everything on it is on the profile.`);
    // On a small screen the profile is below the box, so show what the card did.
    if (profile.current && profile.current.getBoundingClientRect().top > window.innerHeight * 0.6) {
      const isStill = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      profile.current.scrollIntoView({ behavior: isStill ? "instant" : "smooth", block: "start" });
    }
  }

  function addNote(text: string) {
    setAdded({ ...added, [client.name]: [{ text, date: today }, ...(added[client.name] ?? [])] });
    setNews(`Noted. It’ll be there the next time ${firstNameOf(client)} is in.`);
  }

  function startOver() {
    setClient(openingClient);
    setQuery("");
    setRisk(undefined);
    setIsFiltering(false);
    setAdded({});
    setNews(help);
  }

  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-x-12 gap-y-4">
        <h3 className="blendiq-demo-heading xl:max-w-md!">What did we do last time?</h3>
        <p className="max-w-lg text-lg leading-8 text-pretty text-white/80">
          Pull a client’s card and it’s all there: what you mixed, how it turned out, what to watch for and when they were last in.
          It’s on every plan, for as many clients as you have.
        </p>
      </div>

      <div className="mt-8 grid grid-cols-1 items-start gap-x-8 gap-y-7 lg:grid-cols-[19rem_minmax(0,1fr)] xl:grid-cols-[22rem_minmax(0,1fr)] xl:gap-x-10">
        <div className="mx-auto w-full max-w-md [--ring:#fff] lg:sticky lg:top-38">
          <div
            role="group"
            aria-label="Client cards"
            className="relative"
            style={{ height: `${clients.length * cardGap + 1 + boxDepth}rem` }}
          >
            <div className={cn(boxInsideClass, "h-30")} />
            {/* Cards are taller than the box. This keeps them from showing under it. */}
            <div className="absolute inset-x-2 inset-y-0 [clip-path:inset(-2rem_-2rem_1rem)] sm:inset-x-4">
              {clients.map((other, index) => {
                const place = found.indexOf(other);
                const isOut = other === client;
                const { days, risk: itsRisk } = lastSeen(other);
                return (
                  <button
                    key={other.name}
                    type="button"
                    aria-pressed={isOut}
                    onClick={() => pull(other)}
                    // Only the card itself can be pressed, not the empty space beside its tab.
                    className={cn(
                      "group pointer-events-none absolute inset-x-0 top-1 outline-none transition-[translate,visibility] duration-500 ease-pop *:*:pointer-events-auto *:*:cursor-pointer",
                      place < 0 && "invisible ease-in",
                    )}
                    style={{ translate: `0 ${place < 0 ? clients.length * cardGap + 1 : (clients.length - found.length + place) * cardGap}rem` }}
                  >
                    <PaperCard
                      place={index}
                      className={cn("transition-[translate] duration-300 ease-pop", isOut ? "-translate-y-1.5" : "group-hover:-translate-y-1.5 group-focus-visible:-translate-y-1.5")}
                      tabClassName={cn("group-focus-visible:outline-3 group-focus-visible:-outline-offset-3 group-focus-visible:outline-[#d4276d]", isOut && "border-[#d4276d] bg-[#d4276d] text-white group-focus-visible:outline-white")}
                      tab={
                        <>
                          <span className="truncate">{other.name}</span>
                          {other.isBirthday && <Cake role="img" aria-label="Birthday today" className="size-4 shrink-0" />}
                          {itsRisk !== "Low risk" && (
                            <span className={cn("ml-auto size-2.5 shrink-0 rounded-full ring-1", isOut ? "ring-white" : "ring-black/15", riskColors[itsRisk])}>
                              <span className="sr-only">, last in {days} days ago</span>
                            </span>
                          )}
                        </>
                      }
                    />
                  </button>
                );
              })}
            </div>
            {!found.length && <p className="absolute inset-x-0 bottom-36 text-center font-semibold text-white/80">No clients found</p>}
            <BoxFront className="grid h-24 place-items-center px-5">
              <label className="flex h-13 w-full items-center gap-2.5 rounded-lg bg-[#fffaf1] px-3.5 text-[#33241a] ring-3 ring-[#e8c987] focus-within:ring-white">
                <Search aria-hidden="true" className="size-4.5 shrink-0" />
                <span className="sr-only">Search clients</span>
                <input
                  type="search"
                  autoComplete="off"
                  placeholder="Search clients"
                  value={query}
                  maxLength={40}
                  onChange={(event) => setQuery(event.currentTarget.value)}
                  onKeyDown={(event) => {
                    if (event.key === "Enter" && found.length) pull(found[0]);
                    // Clears what's typed, and doesn't close the demo too.
                    if (event.key === "Escape" && query) event.stopPropagation();
                  }}
                  className="h-full w-full min-w-0 bg-transparent text-base outline-none placeholder:text-[#33241a]/65"
                />
              </label>
            </BoxFront>
          </div>

          <div className="mt-4 flex items-center justify-between gap-3">
            <p role="status" className="text-sm text-white/80">
              {found.length} {found.length === 1 ? "client" : "clients"}
              {risk && ` · ${risks.find(({ name }) => name === risk)!.detail}`}
            </p>
            <button
              type="button"
              aria-expanded={isFiltering}
              aria-controls={filtersId}
              onClick={() => setIsFiltering(!isFiltering)}
              className={cn("flex min-h-11 shrink-0 cursor-pointer items-center gap-2 rounded-full border px-4 text-sm font-semibold transition-colors", risk ? "border-white bg-white text-[#1d3363]" : "border-white/30 hover:bg-white/10")}
            >
              <ListFilter aria-hidden="true" className="size-4" />
              {risk ?? "Last visit"}
            </button>
          </div>
          {/* The choices come out of the button. */}
          <div id={filtersId} role="group" aria-label="Last visit" inert={!isFiltering} className={cn("grid transition-[grid-template-rows] duration-300", isFiltering ? "grid-rows-[1fr]" : "grid-rows-[0fr]")}>
            <div className="-m-1 flex min-h-0 flex-wrap justify-end gap-2 overflow-hidden p-1">
              {[undefined, ...risks.map(({ name }) => name)].map((other, index) => (
                <button
                  key={other ?? "all"}
                  type="button"
                  aria-pressed={other === risk}
                  onClick={() => setRisk(other)}
                  className={cn(
                    "mt-2 min-h-10 origin-top-right cursor-pointer rounded-full border px-3.5 text-sm font-semibold transition duration-300",
                    isFiltering ? "ease-pop" : "translate-x-6 -translate-y-6 scale-50 opacity-0",
                    other === risk ? "border-white bg-white text-[#1d3363]" : "border-white/30 hover:bg-white/10",
                  )}
                  style={{ transitionDelay: isFiltering ? `${(risks.length - index) * 40}ms` : undefined } as CSSProperties}
                >
                  {other ?? "All clients"}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div ref={profile} className="scroll-mt-40">
          <Profile key={client.name} client={client} notes={[...(added[client.name] ?? []), ...client.notes]} onNote={addNote} />
        </div>
      </div>

      <div className="mt-6 flex flex-wrap items-center justify-between gap-x-8 gap-y-3 [--ring:#fff]">
        <p role="status" className="text-white/80">{news}</p>
        <button
          type="button"
          onClick={startOver}
          className="flex min-h-11 cursor-pointer items-center gap-2 rounded-full border border-white/25 px-4.5 text-sm font-semibold transition-colors hover:bg-white/10"
        >
          <RotateCcw aria-hidden="true" className="size-4" />
          Start over
        </button>
      </div>
    </>
  );
}

function Profile({ client, notes, onNote }: { client: Client; notes: Note[]; onNote: (text: string) => void }) {
  const { name, phone, isBirthday, allergies, patchTest, photos, services, visits } = client;
  const { days, risk } = lastSeen(client);
  const isOld = patchTest !== undefined && isPatchTestOld(patchTest);
  const noShows = visits.filter(({ status }) => status === "No-show").length;

  return (
    <div className="blendiq-app rounded-2xl border border-(--app-border) p-3 text-sm leading-[1.4] shadow-xl shadow-black/25 motion-safe:animate-in motion-safe:duration-500 motion-safe:fade-in motion-safe:slide-in-from-bottom-6 sm:p-4 lg:motion-safe:slide-in-from-bottom-0 lg:motion-safe:slide-in-from-left-10">
      <div className="flex flex-wrap items-center gap-x-5 gap-y-3 p-1">
        <div className="flex min-w-56 flex-1 items-center gap-3.5">
          <AppAvatar className="size-13 text-base">{initialsOf(client)}</AppAvatar>
          <div>
            <h4 className="flex items-center gap-2 text-xl leading-snug font-bold">
              {name}
              {isBirthday && <Cake role="img" aria-label="Birthday today" className="size-4.5 text-(--app-accent)" />}
            </h4>
            <p className="flex items-center gap-1.5 text-[13px] text-(--app-muted)"><Phone aria-hidden="true" className="size-3.5" />{phone}</p>
            {risk !== "Low risk" && <p className={cn("text-[13px] font-semibold", riskTextColors[risk])}>{days} days ago · {risk}</p>}
          </div>
        </div>
        {(allergies || patchTest || noShows > 0) && (
          <div className="space-y-1.5 max-sm:w-full">
            {(allergies || patchTest) && (
              <p
                className={cn(
                  "flex items-center gap-2.5 rounded-[8px] border px-3 py-2 font-medium",
                  allergies ? "border-(--status-error-line) bg-(--status-error-soft) font-semibold text-(--status-error-ink)"
                    : isOld ? "border-(--status-warning-line) bg-(--status-warning-soft) text-(--status-warning-ink)"
                    : "border-(--app-border) bg-(--app-card) text-(--app-muted)",
                )}
              >
                {allergies ? <TriangleAlert aria-hidden="true" className="size-4.5 shrink-0" /> : <FlaskConical aria-hidden="true" className="size-4.5 shrink-0" />}
                {allergies ? `Allergies: ${allergies}` : `Patch test ${fullDay.format(Date.parse(patchTest!))}${isOld ? ", over 6 months ago" : ""}`}
              </p>
            )}
            {noShows > 0 && (
              <p className="flex items-center gap-1.5 text-[13px] text-(--app-warning)"><UserX aria-hidden="true" className="size-4" />{noShows} past {noShows === 1 ? "no-show" : "no-shows"}</p>
            )}
          </div>
        )}
      </div>

      <div className="mt-3 grid grid-cols-1 gap-3 xl:grid-cols-2">
        <Section icon={FlaskConical} title="Saved services" className="xl:row-span-1">
          <ul className="space-y-2">
            {services.map((service) => <SavedService key={service.name} service={service} />)}
          </ul>
        </Section>
        <Section icon={ImageIcon} title="Library" className="flex flex-col">
          {photos ? (
            <BeforeAfter before={photos.before} after={photos.after} title={photos.title} className="min-h-48 flex-1 rounded-[8px]" />
          ) : (
            <div className="grid min-h-32 flex-1 place-content-center rounded-[8px] border border-dashed border-(--app-border) p-4 text-center">
              <p className="font-semibold">No media yet</p>
              <p className="text-[13px] text-(--app-muted)">Keep before and after photos here.</p>
            </div>
          )}
        </Section>
        <Section icon={NotebookPen} title="Notes">
          <NoteForm name={firstNameOf(client)} onNote={onNote} />
          <ul className="divide-y divide-(--app-border)">
            {notes.map(({ text, date }, index) => (
              // Counted from the oldest, so the ones already there stay as they are.
              <li key={notes.length - index} className="py-2.5 last:pb-0 motion-safe:animate-in motion-safe:duration-300 motion-safe:fade-in motion-safe:slide-in-from-top-2">
                <p className="wrap-anywhere">{text}</p>
                <p className="mt-0.5 text-[13px] text-(--app-muted)">{dayOf(date)}</p>
              </li>
            ))}
          </ul>
        </Section>
        <Section icon={History} title="Appointment history">
          <ul className="divide-y divide-(--app-border)">
            {visits.map(({ date, service, price, status }) => (
              <li key={date} className="flex items-center gap-3 py-2.5 first:pt-0 last:pb-0">
                <div className="min-w-0 flex-1">
                  <p className="font-semibold">{service}</p>
                  <p className="text-[13px] text-(--app-muted)">{dayOf(date)}</p>
                </div>
                {status && (
                  <span className={cn("rounded-[6px] px-2 py-1 text-xs font-bold", status === "No-show" ? "bg-(--app-warning-soft) text-(--app-warning)" : "bg-(--app-selected) text-(--app-on-selected)")}>
                    {status}
                  </span>
                )}
                <span className={cn("font-semibold tabular-nums", status === "No-show" && "text-(--app-muted) line-through")}>{dollars(price)}</span>
              </li>
            ))}
          </ul>
        </Section>
      </div>
    </div>
  );
}

function Section({ icon: Icon, title, className, children }: { icon: LucideIcon; title: string; className?: string; children: ReactNode }) {
  return (
    <section className={cn("rounded-[10px] border border-(--app-border) bg-(--app-card) p-3.5 sm:p-4", className)}>
      <h5 className="mb-3 flex items-center gap-2 text-[15px] font-bold"><Icon aria-hidden="true" className="size-4 text-(--app-accent)" />{title}</h5>
      {children}
    </section>
  );
}

/** A service with what went into it, as the app keeps it. */
function SavedService({ service: { name, materials, note } }: { service: Service }) {
  return (
    <li className="rounded-[8px] border border-(--app-border) px-3 py-2.5">
      <div className="flex items-center gap-3">
        <span className="grid size-8 shrink-0 place-items-center rounded-[8px] bg-(--app-selected) text-(--app-on-selected)"><Scissors aria-hidden="true" className="size-4" /></span>
        <div>
          <p className="font-semibold">{name}</p>
          <p className="text-[13px] text-(--app-muted)">{materials ? `${materials.length} materials` : "Note only"}</p>
        </div>
      </div>
      {note && <p className="mt-2 text-(--app-muted)">{note}</p>}
      {materials && (
        <ul className="mt-1.5">
          {materials.map(([id, amount]) => {
            const { name: product, color, unit } = productOf(id);
            return (
              <li key={id} className="flex items-center gap-2.5 border-t border-(--app-border) py-2 last:pb-0">
                <Package aria-hidden="true" className="size-4 shrink-0" style={{ color }} />
                <span className="flex-1">{product}</span>
                <b className="tabular-nums">{amount} {unit}</b>
              </li>
            );
          })}
        </ul>
      )}
    </li>
  );
}

function NoteForm({ name, onNote }: { name: string; onNote: (text: string) => void }) {
  const [text, setText] = useState("");

  function add(event: FormEvent) {
    event.preventDefault();
    if (!text.trim()) return;
    onNote(text.trim());
    setText("");
  }

  return (
    <form onSubmit={add} className="mb-1 flex gap-2">
      <input
        type="text"
        autoComplete="off"
        aria-label={`New note about ${name}`}
        placeholder="Write a note"
        maxLength={140}
        value={text}
        onChange={(event) => setText(event.currentTarget.value)}
        className="min-h-11.5 w-full min-w-0 rounded-[10px] border border-(--app-border) bg-(--app-background) px-3 text-base placeholder:text-(--app-muted) sm:text-sm"
      />
      <button type="submit" className={cn(appButtonClass, "shrink-0 cursor-pointer")}>Add</button>
    </form>
  );
}
