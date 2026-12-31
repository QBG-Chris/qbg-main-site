import type { ReactNode } from "react";
import Image from "next/image";
import {
  ArrowUpRight, BatteryFull, BookUser, Boxes, Calculator, CalendarClock, CalendarDays, Check, ChevronRight, ClipboardPenLine,
  Clock3, FlaskConical, House, Images, Info, LayoutDashboard, Menu, RefreshCw, Settings, Signal, Ticket, Trash2, TrendingUp,
  Wallet, Wifi, type LucideIcon,
} from "lucide-react";
import blendiqIcon from "@/public/email/auth/blendiq-icon.png";
import blondeAfter from "@/public/blendiq/portfolio/blonde-after.webp";
import blondeBefore from "@/public/blendiq/portfolio/blonde-before.webp";
import copperBefore from "@/public/blendiq/portfolio/copper-before.webp";
import glossBefore from "@/public/blendiq/portfolio/gloss-before.webp";
import honeyPhoto from "@/public/blendiq/portfolio/menu-color.webp";
import caramelPhoto from "@/public/blendiq/portfolio/menu-cut.webp";
import { cn } from "@/lib/utils";
import { AppAvatar, AppClientCard, AppSectionTitle, PhoneFrame, appCardClass } from "./app-ui";
import Comparison from "./comparison";

/**
 * Two of the app's screens, for the top of /blend-iq. Everything is the size it is in the app (its home_dashboard.dart,
 * home_shell.dart and client_vault_page.dart), and then the whole screen shrinks to `--scale`.
 */
function Screen({ className, children }: { className: string; children: ReactNode }) {
  return <div className={cn("absolute top-0 left-0 size-[calc(100%/var(--scale))] origin-top-left scale-(--scale)", className)}>{children}</div>;
}

const mutedClass = "text-[13px] text-(--app-muted)";

const menu: { heading?: string; items: [LucideIcon, string][] }[] = [
  { items: [[LayoutDashboard, "Home"]] },
  {
    heading: "Workspace",
    items: [
      [BookUser, "Client Vault"], [ClipboardPenLine, "Docs"], [CalendarDays, "Appointment Book"], [Wallet, "Finance Tracker"],
      [Boxes, "Backbar Butler"], [CalendarClock, "Online Booking"], [Ticket, "Punch Cards"],
    ],
  },
  { heading: "Tools", items: [[Calculator, "Level Calculator"], [FlaskConical, "Formula Selector"]] },
  { heading: "Account", items: [[Settings, "Settings"], [Info, "About"]] },
];

const stats: [LucideIcon, string, string][] = [
  [CalendarDays, "Appointments", "4"],
  [Wallet, "Earned today", "$228.00"],
  [TrendingUp, "Expected total", "$488.00"],
  [Clock3, "Time booked", "5 hr 30 min"],
];

/** The first of the day's four clients. The rest are below the edge of the screen. */
const visits = [
  { initials: "BM", name: "Bella Moreno", service: "Haircut", time: "9:00 AM", details: "45 min · $80.00" },
  { initials: "DK", name: "Dana Kowalski", service: "Root touch-up", time: "10:00 AM", details: "1 hr 30 min · $110.00" },
];

/** The app's day_arc.dart: the sun's way across the sky from eight to six, 52 degrees to either side of the top. */
const arc = { width: 400, height: 188, radius: 226, reach: 52 };
function onArc(hour: number, out = 0) {
  const turn = -arc.reach + 2 * arc.reach * ((hour - 8) / 10);
  const angle = (turn * Math.PI) / 180;
  const round = (value: number) => Math.round(value * 10) / 10;
  return {
    x: round(arc.width / 2 + Math.sin(angle) * (arc.radius + out)),
    y: round(38 + arc.radius - Math.cos(angle) * (arc.radius + out)),
    turn: round(turn),
  };
}
const [dawn, dusk] = [onArc(8), onArc(18)];
const sun = onArc(12.25);
/** Ten o'clock is too close to nine for its time to fit. */
const marks: { hour: number; label?: string; isDone?: boolean }[] = [
  { hour: 9, label: "9:00", isDone: true }, { hour: 10, isDone: true }, { hour: 13, label: "1:00" }, { hour: 16, label: "4:00" },
];

function DayArc() {
  return (
    <svg viewBox={`0 0 ${arc.width} ${arc.height}`} className="absolute top-3.5 right-6 h-47 w-[calc(54%-1.5rem)]">
      <path
        d={`M${dawn.x} ${dawn.y} A${arc.radius} ${arc.radius} 0 0 1 ${dusk.x} ${dusk.y}`}
        fill="none" stroke="#fff" strokeOpacity={0.38} strokeWidth={1.4} strokeDasharray="5 5.5" strokeLinecap="round"
      />
      {marks.map(({ hour, label, isDone }) => {
        const place = onArc(hour);
        const above = onArc(hour, 24);
        return (
          <g key={hour}>
            <circle cx={place.x} cy={place.y} r={6.5} fill={isDone ? "#86efac" : "#3a2835"} stroke={isDone ? "#86efac" : "#fff"} strokeWidth={2} />
            {isDone && <Check x={place.x - 4.5} y={place.y - 4.5} width={9} height={9} stroke="#052e16" strokeWidth={3} />}
            {label && (
              <text
                x={above.x} y={above.y} transform={`rotate(${above.turn} ${above.x} ${above.y})`}
                textAnchor="middle" dominantBaseline="central" fill="#fff" fillOpacity={0.8} fontSize={12} fontWeight={600}
              >
                {label}
              </text>
            )}
          </g>
        );
      })}
      <circle cx={sun.x} cy={sun.y} r={13} fill="#fde68a" className="drop-shadow-[0_0_12px_#fbbf24]" />
    </svg>
  );
}

/** Dawn on the left, warm through the middle and dusk on the right, as they are at a quarter past twelve. */
const skyClass =
  "bg-[radial-gradient(circle_48cqw_at_5%_100%,#f0a35c57,#c2416b57_42%,#c2416b00),radial-gradient(circle_48cqw_at_50%_105%,#f472b672,#9d2c5f72_42%,#9d2c5f00),radial-gradient(circle_48cqw_at_95%_100%,#8a5cf067,#43307e67_42%,#43307e00)]";

/** The app's Home screen on a computer. */
export function DashboardPreview({ className }: { className?: string }) {
  return (
    <div
      role="img"
      aria-label="BlendIQ’s home screen on a computer. The sun crosses the sky past the day’s four appointments, with what’s been earned so far and who is up next below it."
      data-snow="card"
      className={cn("blendiq-app relative h-[39rem] min-w-0 overflow-hidden rounded-2xl shadow-2xl shadow-black/50 [--scale:0.8]", className)}
    >
      <Screen className="flex flex-col text-sm leading-[1.45]">
        <div className="flex h-18 shrink-0 items-center">
          <div className="flex w-68 shrink-0 items-center gap-3 px-5 text-xl font-extrabold tracking-[-0.03em]">
            <Image src={blendiqIcon} alt="" className="size-9 rounded-[14px]" />
            BlendIQ
          </div>
          <div className="flex-1 pl-7">
            <p className="text-base leading-[1.3] font-bold tracking-[-0.0125em]">Home</p>
            <p className={mutedClass}>Your day at a glance</p>
          </div>
          <p className="flex items-center gap-2.5 pr-7 font-semibold">
            <AppAvatar className="size-8.5 text-base font-semibold">M</AppAvatar>
            Maya Brooks
            <span className="rounded-full bg-(--app-idle) px-3 py-1 font-medium">PRO</span>
          </p>
        </div>

        <div className="flex min-h-0 flex-1">
          <div className="w-68 shrink-0 border-r border-(--app-border) bg-(--app-card) px-3 pt-4 font-medium">
            {menu.map(({ heading, items }) => (
              <div key={items[0][1]}>
                {heading && <p className="px-3 pt-5.5 pb-1.5 text-xs leading-[1.3] font-semibold tracking-[1px] text-(--app-muted) uppercase">{heading}</p>}
                {items.map(([Icon, label]) => (
                  <p
                    key={label}
                    className={cn(
                      "flex h-11.5 items-center gap-3 rounded-[14px] px-3 [&_svg]:size-4.75",
                      heading ? "[&_svg]:text-(--app-muted)" : "bg-(--app-selected) font-semibold text-(--app-on-selected)",
                    )}
                  >
                    <Icon />
                    {label}
                  </p>
                ))}
              </div>
            ))}
          </div>

          <div className="@container min-w-0 flex-1 px-7 pt-7">
            {/* Dusk in either theme, like in the app. */}
            <div className="relative flex min-h-53 flex-col justify-center overflow-hidden rounded-[28px] border border-white/20 bg-[#1e131c] py-6 pr-[calc(54%+1rem)] pl-8 text-white dark:bg-[#1a1118]">
              <div className={cn("absolute inset-0", skyClass)} />
              <DayArc />
              <div className="relative">
                <p className="text-xs leading-[1.3] font-semibold tracking-[1px] uppercase opacity-88">Tuesday, January 12</p>
                <p className="mt-1.5 text-[34px] leading-[1.12] font-extrabold tracking-[-0.9px]">Good afternoon, Maya</p>
                <div className="mt-5 flex items-center gap-2.5">
                  <span className="grid size-11 shrink-0 place-items-center rounded-full border border-white/35"><RefreshCw className="size-4.5" /></span>
                  <span className="flex h-11 items-center gap-2 rounded-[14px] bg-[#e78ab1] px-4 font-bold whitespace-nowrap text-black dark:bg-(--app-accent)">
                    <CalendarDays className="size-4.5" />
                    Appointment book
                  </span>
                </div>
              </div>
            </div>

            <div className="mt-5 grid grid-cols-4 gap-4">
              {stats.map(([Icon, label, value]) => (
                <div key={label} className={cn(appCardClass, "p-3.5")}>
                  <p className="flex items-center gap-2 text-xs leading-[1.3] font-semibold whitespace-nowrap text-(--app-muted)">
                    <Icon className="size-4 shrink-0 text-(--app-accent)" />
                    {label}
                  </p>
                  <p className="mt-2.5 text-2xl leading-[1.12] font-extrabold tracking-[-0.8px] whitespace-nowrap">{value}</p>
                </div>
              ))}
            </div>

            <div className="mt-5 grid grid-cols-[3fr_2fr] items-start gap-5">
              <div className={cn(appCardClass, "p-5")}>
                <p className="flex h-9 items-center justify-between text-base font-bold tracking-[-0.0125em]">
                  Today’s clients
                  <span className="px-4 text-sm tracking-normal text-(--app-accent)">View all</span>
                </p>
                <div className="mt-1.5 flex h-10 items-center justify-between">
                  <p className={mutedClass}>2 of 4 completed</p>
                  <p className="flex items-center gap-2.5 pr-3 text-[13px]">
                    Show canceled
                    <span className="flex h-6.5 w-10.5 items-center rounded-full border-2 border-(--app-muted)/25 bg-(--app-border) px-1">
                      <span className="size-3.25 rounded-full bg-(--app-muted)" />
                    </span>
                  </p>
                </div>
                <div className="mb-2 h-2 rounded-full bg-(--app-border)">
                  <div className="h-full w-1/2 rounded-full bg-(--app-accent)" />
                </div>
                {visits.map(({ initials, name, service, time, details }) => (
                  <div key={name} className="flex items-center gap-3 border-b border-(--app-border) px-0.5 py-4 leading-[1.3]">
                    <AppAvatar className="text-sm">{initials}</AppAvatar>
                    <div className="min-w-0 flex-1">
                      <p className={mutedClass}>{time}</p>
                      <p className="font-semibold">{name}</p>
                      <p className={cn(mutedClass, "mt-1")}>{service}</p>
                      <p className={cn(mutedClass, "mt-2 flex items-center gap-2")}>
                        <span className="rounded-full bg-(--status-success-soft) px-2.5 py-1 text-xs leading-[1.3] font-semibold text-(--status-success-ink)">Completed</span>
                        {details}
                      </p>
                    </div>
                    <ChevronRight className="size-4.25 text-(--app-muted)" />
                  </div>
                ))}
              </div>

              <div className="space-y-5">
                <div className={cn(appCardClass, "border-(--app-accent)/30 bg-linear-to-br from-(--app-accent)/8 to-transparent p-5")}>
                  <p className="text-base leading-[1.3] font-bold tracking-[-0.0125em]">Up next</p>
                  <p className={cn(mutedClass, "mt-1.25")}>1:00 PM · 2 hr 30 min</p>
                  <p className="mt-4 flex items-center gap-3 text-xl leading-[1.22] font-extrabold tracking-[-0.5px]">
                    <AppAvatar className="size-10.5 text-sm tracking-normal">AW</AppAvatar>
                    Amara Whitfield
                  </p>
                  <p className="mt-3.5">Balayage, Gloss</p>
                  <p className="mt-3 text-(--app-muted)">Try a warmer gloss this time.</p>
                  <p className="mt-4.5 flex h-9 w-fit items-center gap-2 rounded-[14px] border border-(--app-muted)/35 bg-(--app-card) px-4 font-bold whitespace-nowrap">
                    <BookUser className="size-4.5" />
                    Review appointment
                  </p>
                </div>
                <div className={cn(appCardClass, "flex h-60 items-start justify-between p-5")}>
                  <div>
                    <p className="text-base leading-[1.3] font-bold tracking-[-0.0125em]">Financial overview</p>
                    <p className={cn(mutedClass, "mt-1.25")}>Today’s completed appointments</p>
                  </div>
                  <ArrowUpRight className="mt-3 mr-3 size-4.75 shrink-0" />
                </div>
              </div>
            </div>
          </div>
        </div>
      </Screen>
    </div>
  );
}

/** Latest first. The photos from their last visit are above these. */
const library = [honeyPhoto, caramelPhoto, glossBefore, copperBefore];

/** The next client in the Client Vault. Always dark, to show the app's dark mode beside the dashboard. */
export function ClientVaultPreview({ className }: { className?: string }) {
  return (
    <PhoneFrame
      role="img"
      aria-label="BlendIQ’s Client Vault on a phone in dark mode, with Amara Whitfield’s phone number and email, buttons to call, text, email or book them, and a before and after of their last balayage."
      data-app-theme="dark"
      className={cn("relative h-[39rem] w-74 shrink-0 shadow-2xl shadow-black/50 [--scale:0.736]", className)}
    >
      <Screen className="flex flex-col text-sm leading-[1.45]">
        <p className="flex h-11 shrink-0 items-end justify-between px-8 font-semibold">
          12:15
          <span className="flex items-center gap-1.5 pb-0.5"><Signal className="size-4" /><Wifi className="size-4" /><BatteryFull className="size-5" /></span>
        </p>
        <p className="flex h-15 shrink-0 items-center pr-5 pl-4.5 text-base font-bold tracking-[-0.0125em]">
          <Menu className="mr-4 size-5.5" />
          Client Vault
          <House className="ml-auto size-5" />
        </p>

        <div className="flex min-h-0 flex-1 flex-col gap-3 p-4">
          <AppClientCard initials="AW" name="Amara Whitfield" phone="+1 (512) 555-0113" email="amara@example.com" />

          <div className={cn(appCardClass, "flex min-h-0 flex-1 flex-col p-4")}>
            <AppSectionTitle icon={Images} count={library.length} isPicture>Library</AppSectionTitle>
            <div className="relative mt-3 aspect-5/4 shrink-0 overflow-hidden rounded-[10px]">
              <Comparison before={blondeBefore} after={blondeAfter} title="" />
            </div>
            <p className={cn(mutedClass, "flex h-7 shrink-0 items-center")}>Balayage, Gloss · Nov 24, 2026</p>
            <div className="grid min-h-0 flex-1 auto-rows-max grid-cols-2 gap-2 overflow-hidden">
              {library.map((photo) => (
                <div key={photo.src} className="relative aspect-square overflow-hidden rounded-[10px] border border-(--app-border)">
                  <Image src={photo} alt="" fill sizes="7rem" className="object-cover" />
                  <span className="absolute top-2 right-2 grid size-8 place-items-center rounded-full bg-black/55 text-white"><Trash2 className="size-4.5" /></span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </Screen>
    </PhoneFrame>
  );
}
