import type { ReactNode } from "react";
import {
  ArrowLeft, Calendar, Check, ChevronDown, ChevronLeft, ChevronRight, ClipboardCheck, EllipsisVertical, FileText, History,
  Image as ImageIcon, MessageSquareText, PackagePlus, Phone, ReceiptText, Scissors, SlidersHorizontal, TrendingUp,
  TriangleAlert, type LucideIcon,
} from "lucide-react";
import { cn } from "@/lib/utils";
import {
  AppAvatar, AppClientCard, AppSectionTitle, appButtonClass, appCardClass, appDoneClass, appOutlineButtonClass, appPillClass, appRowClass,
  appSegmentClass, appSegmentsClass, appVisitClass, appVisitTones, appWarningClass,
} from "./app-ui";
import BackbarShelf from "./backbar-shelf";
import { openingStock, productOf } from "./backbar-stock";
import { clients } from "./client-cards";
import { dollars, monthSoFar, visitsToday } from "./finance-month";
import FinanceStage, { TaxCard } from "./finance-stage";
import SavedService from "./saved-service";

/** Sample screens for the day on /blend-iq, drawn from the app. Every client is made up. */

const titleClass = "text-base font-bold tracking-[-0.0125em]";
const mutedClass = "text-[13px] text-(--app-muted)";

function Tabs({ tabs }: { tabs: string[] }) {
  return (
    <div className={cn(appSegmentsClass, "flex text-center text-xs")}>
      {tabs.map((tab, index) => (
        <span key={tab} className={cn(appSegmentClass(index === 0), "flex-auto px-1.5 py-2.5")}>{tab}</span>
      ))}
    </div>
  );
}

function Detail({ icon: Icon, children, strong }: { icon: LucideIcon; children: ReactNode; strong?: boolean }) {
  return (
    <p className={cn("flex items-center gap-2.5 text-[13px]", strong ? "font-semibold" : "text-(--app-muted)")}>
      <Icon aria-hidden="true" className="size-3.5 shrink-0 text-(--app-muted)" />
      {children}
    </p>
  );
}

const requestActions = ["Review", "Approve and text Fatima"];

/** `step` counts the buttons pressed: reviewed, then approved. */
export function OnlineBookingScreen({ step, onNext }: { step: number; onNext: () => void }) {
  const isApproved = step >= requestActions.length;
  return (
    <>
      <Tabs tabs={["Requests", "Availability", "Services", "Website"]} />
      <p className={cn(titleClass, "flex items-center gap-2 pt-1.5")}>
        Pending requests <span className={cn(appPillClass, appWarningClass)}>{isApproved ? 1 : 2}</span>
      </p>
      <div className={cn(appCardClass, "space-y-2 p-4")}>
        <div className="flex items-center gap-3 pb-0.5">
          <AppAvatar>FH</AppAvatar>
          <div>
            <p className="font-semibold">Fatima Haddad</p>
            <p className={mutedClass}>Balayage, Gloss</p>
          </div>
        </div>
        <Detail icon={Calendar} strong>Friday, Jan 15, 2027 · 11:00 AM</Detail>
        <Detail icon={Phone}>+1 (512) 555-0176</Detail>
        <Detail icon={FileText}>First time, medium length hair.</Detail>
        <Detail icon={ImageIcon}>1 inspo photo</Detail>
        {isApproved ? (
          <p role="status" className={cn(appButtonClass, appDoneClass, "mt-3.5")}>
            <Check aria-hidden="true" className="size-4.5" />
            Approved, text sent
          </p>
        ) : (
          <button type="button" onClick={onNext} className={cn(appButtonClass, "mt-3.5 w-full cursor-pointer")}>
            <ClipboardCheck aria-hidden="true" className="size-4.5" />
            {requestActions[step]}
          </button>
        )}
      </div>
      <div className={cn(appCardClass, "space-y-2 p-4")}>
        <div className="flex items-center gap-3 pb-0.5">
          <AppAvatar>IO</AppAvatar>
          <div>
            <p className="font-semibold">Imani Okafor</p>
            <p className={mutedClass}>Haircut</p>
          </div>
        </div>
        <Detail icon={Calendar} strong>Wednesday, Jan 20, 2027 · 3:30 PM</Detail>
        <Detail icon={Phone}>+1 (512) 555-0158</Detail>
        <Detail icon={History}>Submitted Jan 11, 2027, 10:42 PM</Detail>
      </div>
    </>
  );
}

const hourHeight = 56;
const appointments = [
  { start: 9, minutes: 45, name: "Bella Moreno", time: "9:00 AM – 9:45 AM", tone: appVisitTones.done },
  { start: 10, minutes: 90, name: "Dana Kowalski", time: "10:00 AM – 11:30 AM", service: "Root touch-up", tone: appVisitTones.booked },
  { start: 12, minutes: 60, name: "Unavailable", time: "12:00 PM – 1:00 PM", tone: cn(appVisitTones.busy, "before:hidden") },
  { start: 13, minutes: 150, name: "Amara Whitfield", time: "1:00 PM – 3:30 PM", service: "Balayage, Gloss", tone: appVisitTones.booked },
  { start: 16, minutes: 60, name: "Priya Shah", time: "4:00 PM – 5:00 PM", service: "Haircut", tone: appVisitTones.booked },
];

export function AppointmentBookScreen() {
  const roundClass = "grid size-10 place-items-center rounded-full border border-(--app-muted)/35 bg-(--app-card)";
  return (
    <>
      <div aria-hidden="true" className="flex items-center gap-2.5 font-semibold">
        <span className={roundClass}><ChevronLeft className="size-4.5 text-(--app-accent)" /></span>
        Jan 12
        <span className={roundClass}><ChevronRight className="size-4.5 text-(--app-accent)" /></span>
        <span className={cn(appSegmentsClass, "ml-auto grid grid-cols-3 p-0.75 text-center")}>
          {["M", "W", "D"].map((view) => <span key={view} className={cn(appSegmentClass(view === "D"), "size-8 leading-8")}>{view}</span>)}
        </span>
      </div>
      <div className={cn(appCardClass, "overflow-hidden")}>
        <div className="border-b border-(--app-border) px-4 py-2.5">
          <p className={titleClass}>Tuesday, Jan 12</p>
          <p className={mutedClass}>4 appointments · 1 block</p>
        </div>
        <div className="relative h-120 text-xs">
          {["9:00 AM", "10:00 AM", "11:00 AM", "12:00 PM", "1:00 PM", "2:00 PM", "3:00 PM", "4:00 PM"].map((label, index) => (
            <p key={label} className="absolute inset-x-0 flex h-4 items-center gap-2.5 pr-2.5 font-semibold" style={{ top: index * hourHeight + 8 }}>
              <span className="w-16 text-right text-[11px] whitespace-nowrap">{label}</span>
              <span className="flex-1 border-t border-(--app-border)" />
            </p>
          ))}
          {appointments.map(({ start, minutes, name, time, service, tone }) => (
            <div
              key={name}
              className={cn(appVisitClass, tone, "absolute right-3.5 left-19.5 py-1 pr-2 pl-3")}
              style={{ top: (start - 9) * hourHeight + 16, height: (minutes / 60) * hourHeight - 2 }}
            >
              <p className="text-[13px] leading-[1.2] font-bold">{name}</p>
              <p className="mt-0.5 leading-[1.25] text-(--app-muted)">{time}</p>
              {service && <p className="mt-0.5 leading-[1.25] text-(--app-muted)">{service}</p>}
            </div>
          ))}
        </div>
      </div>
    </>
  );
}

const dana = clients.find(({ name }) => name === "Dana Kowalski")!;

export function ClientVaultScreen() {
  return (
    <>
      <AppClientCard initials="DK" name={dana.name} phone={`+1 ${dana.phone}`} email="dana@example.com" />
      <div className={cn(appCardClass, "p-4")}>
        <AppSectionTitle icon={Scissors} count={dana.services.length} isPicture>Saved services</AppSectionTitle>
        <ul className="mt-2.5 space-y-2">
          {dana.services.map((service) => <SavedService key={service.name} service={service} />)}
        </ul>
      </div>
    </>
  );
}

/** The question the app asks when a visit is canceled, and the waitlist it's over. */
export function WaitlistScreen({ booked, onBook }: { booked: boolean; onBook: () => void }) {
  const textButtonClass = "flex min-h-11 items-center px-3 font-bold text-(--app-accent)";
  return (
    <>
      <div className="rounded-[24px] border border-(--app-border) bg-(--app-card) p-5 pb-3 shadow-xl shadow-black/15">
        <p className="text-xl font-extrabold tracking-[-0.5px]">Fill this opening?</p>
        <p className="mt-2.5 mb-2">2 people on your waitlist could take Tuesday, Jan 12.</p>
        {[["Chloe Anders", "4:00 PM · Blowout"], ["Rosa Delgado", "4:15 PM · Bang trim"]].map(([name, visit], index) => (
          <div key={name} className="flex min-h-16 items-center gap-1">
            <div className="min-w-0 flex-1">
              <p className="text-base">{name}</p>
              <p className={mutedClass}>{visit}</p>
            </div>
            <MessageSquareText aria-hidden="true" className="size-5 shrink-0 text-(--app-accent)" />
            {index > 0 ? <span className={textButtonClass}>Book</span> : booked ? (
              <p role="status" className={cn(appPillClass, appDoneClass, "ml-1.5")}><Check aria-hidden="true" className="size-3.5" />Booked</p>
            ) : (
              <button type="button" onClick={onBook} className={cn(textButtonClass, "cursor-pointer rounded-[14px] transition-colors hover:bg-(--app-selected)")}>Book</button>
            )}
          </div>
        ))}
        <p aria-hidden="true" className={cn(textButtonClass, "justify-end")}>Close</p>
      </div>
      {[["Jo Park", "Jan 4 – Feb 13 · Fri", "Color correction"], ["Uma Nair", "Jan 8 – Jan 30 · After 5:00 PM", "Haircut"]].map(([name, when, service]) => (
        <div key={name} className={cn(appRowClass, "flex items-center bg-(--app-card) px-3.5 py-3")}>
          <div className="min-w-0 flex-1">
            <p className="font-semibold">{name}</p>
            <p className="text-[13px]">{when}</p>
            <p className={mutedClass}>{service}</p>
          </div>
          <span className={textButtonClass}>Book</span>
          <EllipsisVertical aria-hidden="true" className="size-4.5" />
        </div>
      ))}
    </>
  );
}

const copper = productOf("copper");
const product = [
  ["Type", copper.type], ["Size", `${copper.size} ${copper.unit}`], ["In stock", "1"], ["Low stock at", `${copper.lowAt}`],
  ["Your cost each", dollars(copper.cost)], ["Barcode", "884486178664"],
];

export function BackbarScreen() {
  return (
    <>
      <Tabs tabs={["Backbar", "Retail", "Shopping list"]} />
      <div className={cn(appCardClass, "p-4 pt-2")}>
        <p className="flex h-11 items-center gap-4 pl-2 text-xl font-extrabold tracking-[-0.5px]">
          <ArrowLeft aria-hidden="true" className="size-5" />
          {copper.name}
          <EllipsisVertical aria-hidden="true" className="ml-auto size-5" />
        </p>
        <div className="mt-1.5 overflow-hidden rounded-[20px] border border-(--app-border) bg-[#e2ece3] bg-[radial-gradient(110%_110%_at_100%_100%,#86c29a42,transparent)] pt-1 dark:bg-[#1b2620]">
          <BackbarShelf products={[copper]} stock={openingStock} hasNames={false} />
        </div>
        <p className={cn(appPillClass, appWarningClass, "mt-3.5")}><TriangleAlert aria-hidden="true" className="size-3.5" />Low stock</p>
        <dl className="mt-3 mb-4 grid grid-cols-2 gap-3">
          {product.map(([term, value]) => (
            <div key={term}>
              <dt className={mutedClass}>{term}</dt>
              <dd className="font-semibold">{value}</dd>
            </div>
          ))}
        </dl>
        <p className={appButtonClass}><PackagePlus aria-hidden="true" className="size-4.5" />Restock</p>
      </div>
    </>
  );
}

const month = monthSoFar(visitsToday.map(({ client }) => client), []);
const taxRate = 20;

export function FinanceScreen() {
  return (
    <>
      <FinanceStage month={month} />
      <TaxCard profit={month.profit} rate={taxRate} />
      <div className="flex gap-2 text-[13px] whitespace-nowrap">
        <span className={cn(appOutlineButtonClass, "flex-auto px-2")}><TrendingUp aria-hidden="true" className="size-4 text-(--app-accent)" />Profit by service</span>
        <span className={cn(appOutlineButtonClass, "flex-auto px-2")}><ReceiptText aria-hidden="true" className="size-4 text-(--app-accent)" />Tax summary</span>
      </div>
      <p className={cn(appCardClass, "flex items-center gap-4 px-4 py-3.5 font-semibold")}>
        <SlidersHorizontal aria-hidden="true" className="size-4.5 text-(--app-accent)" />
        <span className="flex-1">Filter activity</span>
        <ChevronDown aria-hidden="true" className="size-4.5" />
      </p>
    </>
  );
}
