import Image from "next/image";
import {
  BookUser, Boxes, Calculator, CalendarClock, CalendarDays, ClipboardPen, Clock, FlaskConical, LayoutDashboard, Menu,
  NotebookPen, TrendingUp, Wallet, type LucideIcon,
} from "lucide-react";
import blendiqIcon from "@/public/email/auth/blendiq-icon.png";
import { cn } from "@/lib/utils";
import { AppAvatar, PhoneFrame, appCardClass } from "./app-ui";

const menu: { heading: string; items: [LucideIcon, string][] }[] = [
  {
    heading: "Workspace",
    items: [
      [BookUser, "Client Vault"], [ClipboardPen, "Docs"], [CalendarDays, "Appointment Book"],
      [Wallet, "Finance Tracker"], [Boxes, "Backbar Butler"], [CalendarClock, "Online Booking"],
    ],
  },
  { heading: "Tools", items: [[Calculator, "Level Calculator"], [FlaskConical, "Formula Selector"]] },
];

const stats: [LucideIcon, string, string, string][] = [
  [CalendarDays, "Appointments", "4", "2 done · 2 left"],
  [Wallet, "Earned today", "$228.00", "Services and tips"],
  [TrendingUp, "Expected total", "$488.00", "With what’s left"],
  [Clock, "Time booked", "5h 30m", "Service time"],
];

const statusClass = {
  Completed: "bg-(--app-success-soft) text-(--app-success)",
  "Up next": "bg-(--app-selected) text-(--app-on-selected)",
  Booked: "bg-(--app-idle) text-(--app-muted)",
};
const clients: [string, string, string, string, string, keyof typeof statusClass][] = [
  ["BM", "Bella Moreno", "Haircut", "9:00 AM", "$80.00", "Completed"],
  ["DK", "Dana Kowalski", "Root touch-up", "10:00 AM", "$110.00", "Completed"],
  ["AW", "Amara Whitfield", "Balayage, Gloss", "1:00 PM", "$200.00", "Up next"],
  ["CA", "Chloe Anders", "Blowout", "4:00 PM", "$60.00", "Booked"],
];

/** The app's Home screen on a computer. */
export function DashboardPreview({ className }: { className?: string }) {
  return (
    <div
      role="img"
      aria-label="BlendIQ’s home screen on a computer, with the day’s four appointments, what’s been earned so far and who is up next."
      data-snow="card"
      className={cn("blendiq-app flex h-[36rem] min-w-0 overflow-hidden rounded-2xl text-[13px] leading-[1.4] shadow-2xl shadow-black/50", className)}
    >
      <div className="flex w-46 shrink-0 flex-col gap-0.5 border-r border-(--app-border) bg-(--app-card) px-2.5 py-4 font-medium">
        <div className="flex items-center gap-2.5 px-1.5 pb-4 text-base font-bold">
          <Image src={blendiqIcon} alt="" className="size-8" />
          BlendIQ
        </div>
        <div className="flex items-center gap-2.5 rounded-lg bg-(--app-selected) px-2.5 py-2 font-semibold text-(--app-on-selected)">
          <LayoutDashboard className="size-4" />
          Home
        </div>
        {menu.map(({ heading, items }) => (
          <div key={heading}>
            <p className="px-2.5 pt-3 pb-1 text-xs font-semibold text-(--app-muted)">{heading}</p>
            {items.map(([Icon, label]) => (
              <div key={label} className="flex items-center gap-2.5 px-2.5 py-2">
                <Icon className="size-4 text-(--app-muted)" />
                {label}
              </div>
            ))}
          </div>
        ))}
      </div>

      <div className="flex min-w-0 flex-1 flex-col gap-3.5 p-5.5 pb-0">
        <div className="flex items-center justify-between gap-4">
          <div>
            <p className="text-xs font-semibold text-(--app-muted)">Tuesday, January 12</p>
            <p className="text-[25px] leading-tight font-bold tracking-tight">Good afternoon, Maya</p>
          </div>
          <span className="flex h-10 items-center gap-2 rounded-[10px] bg-(--app-accent) px-3.5 font-bold whitespace-nowrap text-(--app-on-accent)">
            <CalendarDays className="size-4" />
            Appointment book
          </span>
        </div>

        <div className="grid grid-cols-4 gap-3">
          {stats.map(([Icon, label, value, note]) => (
            <div key={label} className={cn(appCardClass, "px-3 py-2.5")}>
              <p className="flex items-center gap-1.5 text-xs font-semibold whitespace-nowrap text-(--app-muted)">
                <Icon className="size-3.5 shrink-0 text-(--app-accent)" />
                {label}
              </p>
              <p className="mt-1 text-[21px] font-bold tracking-tight">{value}</p>
              <p className="text-xs text-(--app-muted)">{note}</p>
            </div>
          ))}
        </div>

        <div className="grid grid-cols-[minmax(0,1.55fr)_minmax(0,1fr)] items-start gap-3.5">
          <div className={cn(appCardClass, "p-4 pb-1")}>
            <p className="flex justify-between text-[15px] font-bold">
              Today’s clients
              <span className="text-[13px] text-(--app-on-selected)">View all</span>
            </p>
            <p className="mt-2 mb-1.5 text-xs text-(--app-muted)">2 of 4 completed</p>
            <div className="h-1.25 rounded-full bg-(--app-border)">
              <div className="h-full w-1/2 rounded-full bg-(--app-accent)" />
            </div>
            {clients.map(([initials, name, service, time, price, status]) => (
              <div key={name} className="flex items-center gap-2.5 border-b border-(--app-border) py-3.5 last:border-0">
                <AppAvatar className="size-9 text-xs">{initials}</AppAvatar>
                <div className="min-w-0 flex-1">
                  <p className="truncate font-semibold">{name}</p>
                  <p className="text-xs text-(--app-muted)">{service}</p>
                </div>
                <div className="w-16">
                  <p className="font-semibold">{time}</p>
                  <p className="text-xs text-(--app-muted)">{price}</p>
                </div>
                <span className={cn("w-19 rounded-[6px] py-1 text-center text-xs font-semibold", statusClass[status])}>{status}</span>
              </div>
            ))}
          </div>

          <div className="space-y-3.5">
            <div className="rounded-[10px] border border-(--app-accent)/35 bg-(--app-selected)/60 p-4">
              <p className="text-[15px] font-bold">Up next</p>
              <p className="text-xs text-(--app-muted)">1:00 PM · 2h 30m</p>
              <p className="my-2.5 flex items-center gap-2.5 text-base font-bold">
                <AppAvatar className="size-9 text-xs">AW</AppAvatar>
                Amara Whitfield
              </p>
              <p>Balayage, Gloss</p>
              <p className="text-(--app-muted)">Try a warmer gloss this time.</p>
            </div>
            <div className={cn(appCardClass, "space-y-2 p-4")}>
              <p className="text-[15px] font-bold">Financial overview</p>
              <p className="flex justify-between text-(--app-muted)">Services<span className="text-(--app-foreground)">$190.00</span></p>
              <p className="flex justify-between text-(--app-muted)">Tips<span className="text-(--app-foreground)">$38.00</span></p>
              <p className="flex justify-between border-t border-(--app-border) pt-2 font-bold">Total earned<span>$228.00</span></p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

const strands =
  "repeating-linear-gradient(93deg, rgb(255 255 255 / 9%) 0 1px, transparent 2px 5px, rgb(0 0 0 / 11%) 6px 7px, transparent 8px 11px)";

/** The next client in the Client Vault. Always dark, to show the app's dark mode beside the dashboard. */
export function ClientVaultPreview({ className }: { className?: string }) {
  return (
    <PhoneFrame
      role="img"
      aria-label="BlendIQ’s Client Vault on a phone in dark mode, with Amara Whitfield’s before and after photos, gloss formula and note."
      data-app-theme="dark"
      className={cn("h-[36rem] w-74 shrink-0 text-[13px] shadow-2xl shadow-black/50", className)}
    >
      <p className="flex items-center gap-3 border-b border-(--app-border) px-4.5 pt-6 pb-3.5 text-base font-bold">
        <Menu className="size-4.5" />
        Client Vault
      </p>
      <div className="space-y-3 p-3.5">
        <div className="flex items-center gap-3">
          <AppAvatar className="size-11.5 text-[15px]">AW</AppAvatar>
          <div>
            <p className="text-[17px] font-bold">Amara Whitfield</p>
            <p className="text-(--app-muted)">Last visit Nov 24</p>
          </div>
        </div>
        <div className="grid grid-cols-2 gap-2 font-semibold">
          <div className="flex h-34 items-end rounded-[10px] p-2.5" style={{ background: `${strands}, linear-gradient(#3b251b, #6e4730)` }}>
            Before
          </div>
          <div
            className="flex h-34 items-end rounded-[10px] p-2.5 text-[#21140c]"
            style={{ background: `${strands}, linear-gradient(#4a2e1f, #8c6040 26%, #c9a06b 58%, #ebd3a6)` }}
          >
            After
          </div>
        </div>
        <div className={cn(appCardClass, "p-3.5")}>
          <p className="mb-2 flex items-center gap-2 font-bold"><FlaskConical className="size-4 text-(--app-accent)" />Gloss formula</p>
          <p className="text-(--app-muted)">30 g 9 gold<br />10 g 8 beige<br />40 g gloss developer</p>
        </div>
        <div className={cn(appCardClass, "p-3.5")}>
          <p className="mb-2 flex items-center gap-2 font-bold"><NotebookPen className="size-4 text-(--app-accent)" />Note</p>
          <p className="text-(--app-muted)">Try a warmer gloss this time. Likes a side part and a quiet appointment.</p>
        </div>
      </div>
    </PhoneFrame>
  );
}
