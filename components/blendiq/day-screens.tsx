import type { ReactNode } from "react";
import {
  CalendarDays, Check, FileText, FlaskConical, History, Image as ImageIcon, MessageSquareText, NotebookPen, PackagePlus,
  PiggyBank, Scissors, type LucideIcon,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { AppAvatar, appButtonClass, appCardClass } from "./app-ui";

/** Sample screens for the day on /blend-iq, drawn from the app. Every client is made up. */

function Tabs({ tabs }: { tabs: string[] }) {
  return (
    <div className={cn(appCardClass, "flex overflow-hidden text-center text-xs font-semibold text-(--app-muted)")}>
      {tabs.map((tab, index) => (
        <span key={tab} className={cn("flex-auto px-1 py-3 sm:px-1.5", index === 0 && "bg-(--app-selected) text-(--app-on-selected)")}>
          {tab}
        </span>
      ))}
    </div>
  );
}

function Detail({ icon: Icon, children, strong }: { icon: LucideIcon; children: ReactNode; strong?: boolean }) {
  return (
    <p className={cn("flex items-center gap-2 text-[13px]", strong ? "font-semibold" : "text-(--app-muted)")}>
      <Icon aria-hidden="true" className="size-4 shrink-0 text-(--app-muted)" />
      {children}
    </p>
  );
}

function CardTitle({ icon: Icon, children }: { icon: LucideIcon; children: ReactNode }) {
  return (
    <p className="flex items-center gap-2 font-bold">
      <Icon aria-hidden="true" className="size-4 text-(--app-accent)" />
      {children}
    </p>
  );
}

const requestActions = ["Review", "Approve and text Fatima"];

/** `step` counts the buttons pressed: reviewed, then approved. */
export function OnlineBookingScreen({ step, onNext }: { step: number; onNext: () => void }) {
  return (
    <>
      <Tabs tabs={["Requests", "Availability", "Services", "Website"]} />
      <p className="text-[15px] font-bold">Pending requests</p>
      <div className={cn(appCardClass, "space-y-2.5 p-4")}>
        <div className="flex items-center gap-3">
          <AppAvatar>FH</AppAvatar>
          <div>
            <p className="font-bold">Fatima Haddad</p>
            <p className="text-[13px] text-(--app-muted)">Balayage, Gloss</p>
          </div>
        </div>
        <Detail icon={CalendarDays} strong>Friday, Jan 15 · 11:00 AM</Detail>
        <Detail icon={FileText}>First time, medium length hair.</Detail>
        <Detail icon={ImageIcon}>1 inspo photo</Detail>
        {step < requestActions.length ? (
          <button type="button" onClick={onNext} className={cn(appButtonClass, "w-full cursor-pointer")}>{requestActions[step]}</button>
        ) : (
          <p role="status" className={cn(appButtonClass, "bg-(--app-success-soft) text-(--app-success)")}>
            <Check aria-hidden="true" className="size-4.5" />
            Approved, text sent
          </p>
        )}
      </div>
      <div className={cn(appCardClass, "space-y-2.5 p-4")}>
        <div className="flex items-center gap-3">
          <AppAvatar>IO</AppAvatar>
          <div>
            <p className="font-bold">Imani Okafor</p>
            <p className="text-[13px] text-(--app-muted)">Haircut</p>
          </div>
        </div>
        <Detail icon={CalendarDays} strong>Wednesday, Jan 20 · 3:30 PM</Detail>
        <Detail icon={History}>Sent last night at 10:42 PM</Detail>
      </div>
      <p className="text-[15px] font-bold">Request history</p>
      <div className={cn(appCardClass, "flex items-center gap-3 px-4 py-3")}>
        <div className="flex-1">
          <p className="font-bold">Amara Whitfield</p>
          <p className="text-[13px] text-(--app-muted)">Tuesday, Jan 12 · 1:00 PM</p>
        </div>
        <span className="rounded-[6px] bg-(--app-success-soft) px-2 py-1 text-xs font-bold text-(--app-success)">Approved</span>
      </div>
    </>
  );
}

const hourHeight = 60;
const appointments = [
  { start: 9, minutes: 45, name: "Bella Moreno", detail: "9:00 – 9:45 · Haircut", tone: "border-(--app-success) bg-(--app-success-soft)" },
  { start: 10, minutes: 90, name: "Dana Kowalski", detail: "10:00 – 11:30 · Root touch-up" },
  { start: 12, minutes: 60, name: "Lunch", detail: "12:00 – 1:00 · Blocked", tone: "border-(--app-muted) bg-(--app-idle)" },
  { start: 13, minutes: 150, name: "Amara Whitfield", detail: "1:00 – 3:30 · Balayage, Gloss" },
  { start: 16, minutes: 60, name: "Priya Shah", detail: "4:00 – 5:00 · Haircut" },
];

export function AppointmentBookScreen() {
  return (
    <>
      <div className="flex items-center justify-between">
        <div>
          <p className="text-base font-bold">Tuesday, Jan 12</p>
          <p className="text-[13px] text-(--app-muted)">4 appointments · 1 block</p>
        </div>
        <div aria-hidden="true" className={cn(appCardClass, "flex divide-x divide-(--app-border) overflow-hidden text-[13px] font-semibold")}>
          <span className="px-3 py-2">M</span>
          <span className="px-3 py-2">W</span>
          <span className="bg-(--app-selected) px-3 py-2 text-(--app-on-selected)">D</span>
        </div>
      </div>
      <div className={cn(appCardClass, "relative h-122 overflow-hidden text-xs")}>
        {["9 AM", "10 AM", "11 AM", "12 PM", "1 PM", "2 PM", "3 PM", "4 PM"].map((label, index) => (
          <p
            key={label}
            className="absolute inset-x-0 border-t border-(--app-border)/60 pt-1 pl-2.5 font-semibold text-(--app-muted) first:border-t-0"
            style={{ top: index * hourHeight }}
          >
            {label}
          </p>
        ))}
        {appointments.map(({ start, minutes, name, detail, tone }) => (
          <div
            key={name}
            className={cn("absolute right-2.5 left-15.5 overflow-hidden rounded-[6px] border-l-4 px-2.5 py-1.5", tone ?? "border-(--app-accent) bg-(--app-selected)")}
            style={{ top: (start - 9) * hourHeight + 2, height: (minutes / 60) * hourHeight - 4 }}
          >
            <p className="text-[13px] leading-tight font-bold">{name}</p>
            <p className="text-(--app-muted)">{detail}</p>
          </div>
        ))}
      </div>
    </>
  );
}

export function ClientVaultScreen() {
  return (
    <>
      <div className="flex items-center gap-3">
        <AppAvatar className="size-11.5 text-sm">DK</AppAvatar>
        <div>
          <p className="text-lg leading-snug font-bold">Dana Kowalski</p>
          <p className="text-[13px] text-(--app-muted)">Here now · Root touch-up</p>
        </div>
      </div>
      <div className={cn(appCardClass, "p-4")}>
        <CardTitle icon={FlaskConical}>Root formula</CardTitle>
        <p className="mt-0.5 mb-2 text-[13px] text-(--app-muted)">Saved Dec 1</p>
        {[["Level 5 neutral", "30 g"], ["Level 6 neutral", "30 g"], ["20 vol developer", "60 g"]].map(([shade, amount]) => (
          <p key={shade} className="flex justify-between border-t border-(--app-border) py-2 last:pb-0">{shade}<b>{amount}</b></p>
        ))}
      </div>
      <div className={cn(appCardClass, "space-y-1.5 p-4")}>
        <CardTitle icon={NotebookPen}>Note</CardTitle>
        <p className="text-(--app-muted)">Sensitive at the hairline. Start at the back and check at 25 minutes.</p>
      </div>
      <div className={cn(appCardClass, "space-y-2.5 p-4")}>
        <CardTitle icon={History}>Appointment history</CardTitle>
        {[["Dec 1 · Root touch-up", "$110.00"], ["Oct 20 · Haircut", "$80.00"]].map(([visit, price]) => (
          <p key={visit} className="flex justify-between text-(--app-muted)">
            {visit}<span className="font-semibold text-(--app-foreground)">{price}</span>
          </p>
        ))}
      </div>
    </>
  );
}

export function WaitlistScreen({ booked, onBook }: { booked: boolean; onBook: () => void }) {
  return (
    <>
      <div className={cn(appCardClass, "rounded-2xl p-5")}>
        <p className="text-[19px] font-bold">Fill this opening?</p>
        <p className="mt-1.5 mb-3 text-(--app-muted)">2 people on your waitlist could take Tuesday, Jan 12.</p>
        <div className="flex min-h-18 items-center gap-2.5 border-t border-(--app-border)">
          <div className="flex-1">
            <p className="font-bold">Chloe Anders</p>
            <p className="text-[13px] text-(--app-muted)">4:00 PM · Blowout</p>
          </div>
          {booked ? (
            <p role="status" className="flex items-center gap-1.5 font-bold text-(--app-success)">
              <Check aria-hidden="true" className="size-4.5" />
              Booked
            </p>
          ) : (
            <button type="button" onClick={onBook} className={cn(appButtonClass, "cursor-pointer")}>Book</button>
          )}
        </div>
        <div className="flex items-center gap-2.5 border-t border-(--app-border) pt-3.5">
          <div className="flex-1">
            <p className="font-bold">Rosa Delgado</p>
            <p className="text-[13px] text-(--app-muted)">4:15 PM · Bang trim</p>
          </div>
          <MessageSquareText aria-hidden="true" className="size-5 text-(--app-accent)" />
        </div>
      </div>
      <p className="pt-1.5 text-[15px] font-bold">Still waiting</p>
      <div className={cn(appCardClass, "divide-y divide-(--app-border) px-4")}>
        {[["Jo Park", "Color correction · Fridays only"], ["Uma Nair", "Haircut · After 5:00 PM"]].map(([name, wish]) => (
          <div key={name} className="py-3">
            <p className="font-bold">{name}</p>
            <p className="text-[13px] text-(--app-muted)">{wish}</p>
          </div>
        ))}
      </div>
    </>
  );
}

const product = [
  ["Type", "Color"], ["Size", "4 oz"], ["In stock", "1"], ["Low stock at", "2"], ["Your cost each", "$11.00"], ["Barcode", "Saved"],
];

export function BackbarScreen() {
  return (
    <>
      <Tabs tabs={["Backbar", "Retail", "Shopping list"]} />
      <div className={cn(appCardClass, "p-4.5")}>
        <p className="flex items-center justify-between text-[19px] font-bold">
          Copper
          <span className="rounded-[6px] bg-(--app-warning-soft) px-2.5 py-1 text-xs text-(--app-warning)">Low stock</span>
        </p>
        <dl className="my-4.5 grid grid-cols-2 gap-3.5">
          {product.map(([term, value]) => (
            <div key={term}>
              <dt className="text-[13px] text-(--app-muted)">{term}</dt>
              <dd className="font-bold">{value}</dd>
            </div>
          ))}
        </dl>
        <p className={appButtonClass}><PackagePlus aria-hidden="true" className="size-4.5" />Restock</p>
      </div>
      <p className="pt-1.5 text-[15px] font-bold">Added to your shopping list</p>
      <div className={cn(appCardClass, "divide-y divide-(--app-border) px-4")}>
        {["Copper, 4 oz", "20 vol developer"].map((item) => (
          <p key={item} className="flex justify-between py-3">{item}<span className="text-(--app-muted)">1 left</span></p>
        ))}
      </div>
    </>
  );
}

const income = [
  ["Chloe Anders", "Blowout · Card", "+$72.00"], ["Amara Whitfield", "Balayage, Gloss · Card", "+$240.00"],
  ["Dana Kowalski", "Root touch-up · Card", "+$132.00"], ["Bella Moreno", "Haircut · Cash", "+$96.00"],
];

export function FinanceScreen() {
  return (
    <>
      <div className={cn(appCardClass, "border-(--app-income) px-4 py-3.5")}>
        <p className="font-semibold">Net profit, January</p>
        <p className="text-[28px] leading-tight font-bold tracking-tight text-(--app-income)">$2,184.00</p>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div className={cn(appCardClass, "px-3.5 py-3")}>
          <p className="text-[13px] font-semibold">Income</p>
          <p className="text-lg font-bold text-(--app-income)">$2,696.00</p>
        </div>
        <div className={cn(appCardClass, "px-3.5 py-3")}>
          <p className="text-[13px] font-semibold">Expenses</p>
          <p className="text-lg font-bold text-(--app-on-selected)">$512.00</p>
        </div>
      </div>
      <div className={cn(appCardClass, "px-3 pt-3.5 pb-1")}>
        <p className="pb-1 text-[13px] font-semibold text-(--app-muted)">Today</p>
        {income.map(([name, visit, amount]) => (
          <div key={name} className="flex items-center gap-2.5 py-2">
            <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-(--app-income)/12 text-(--app-income)">
              <Scissors aria-hidden="true" className="size-4" />
            </span>
            <div className="min-w-0 flex-1">
              <p className="font-semibold">{name}</p>
              <p className="truncate text-xs text-(--app-muted)">{visit}</p>
            </div>
            <span className="font-bold text-(--app-income)">{amount}</span>
          </div>
        ))}
      </div>
      <p className={cn(appCardClass, "flex items-center gap-3 px-4 py-3 font-semibold")}>
        <PiggyBank aria-hidden="true" className="size-5 text-(--app-accent)" />
        <span className="flex-1">Set aside for taxes</span>
        <b>$436.80</b>
      </p>
    </>
  );
}
