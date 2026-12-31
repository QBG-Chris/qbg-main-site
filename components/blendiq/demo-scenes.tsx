import type { CSSProperties, ReactNode } from "react";
import {
  BellRing, Check, ConciergeBell, FlaskConical, Gift, ListTodo, Lock, MousePointer2, PiggyBank, Scissors, Search, User, Users,
} from "lucide-react";
import Image from "next/image";
import glossAfter from "@/public/blendiq/portfolio/gloss-after.webp";
import glossBefore from "@/public/blendiq/portfolio/gloss-before.webp";
import { cn } from "@/lib/utils";
import { spectrum } from "./accent-color-bar";
import { PhoneFrame } from "./app-ui";
import BackbarShelf from "./backbar-shelf";
import { colorVisits, openingStock, productOf, takeFormula } from "./backbar-stock";
import { BoxFront, boxInsideClass, PaperCard } from "./client-box";
import { moments } from "./day-moments";
import {
  AppointmentBookScreen, BackbarScreen, ClientVaultScreen, FinanceScreen, OnlineBookingScreen, WaitlistScreen,
} from "./day-screens";
import { dollars, incomeFrom, monthSoFar, setAside, visitsToday } from "./finance-month";
import { formulaColor, formulaNamed, weigh } from "./formulas";
import { hairLevels, mixLevels } from "./hair-levels";
import HairSwatch, { ChartSwatch } from "./hair-swatch";
import { blowoutCard } from "./punch-card";
import PunchCardFace from "./punch-card-face";
import { reminderDays } from "./reminder-timing";
import RollingAmount from "./rolling-amount";
import ServiceMapSheet from "./service-map-sheet";
import { danaSigns, lashZones, mayaSigns, nails, photosAllowed, type Mark } from "./service-maps";

/**
 * The picture on each demo card. It plays while the card is `live:` (see globals.css): under the
 * pointer, focused, or in the middle of a phone's screen. Everything moves with transitions, so a
 * card that's left halfway settles back instead of jumping. Cards hide these from screen readers.
 */

const nothing = () => {};

/** From the first request to the last checkout, while the sun crosses the sky. */
export function DayScene() {
  const angle = (index: number) => -45 + (90 / (moments.length - 1)) * index;
  const screens = [
    <OnlineBookingScreen key="booking" step={0} onNext={nothing} />,
    <AppointmentBookScreen key="book" />,
    <ClientVaultScreen key="vault" />,
    <WaitlistScreen key="waitlist" booked={false} onBook={nothing} />,
    <BackbarScreen key="backbar" />,
    <FinanceScreen key="finance" />,
  ];

  return (
    <>
      <div className="absolute inset-0 bg-[radial-gradient(55%_120%_at_12%_100%,#f0a35c,#c2416b_42%,transparent)] opacity-75 transition-opacity duration-500 live:opacity-0 live:duration-[2600ms]" />
      <div className="absolute inset-0 bg-[radial-gradient(55%_120%_at_88%_100%,#8a5cf0,#43307e_42%,transparent)] opacity-0 transition-opacity duration-500 live:opacity-90 live:duration-[2600ms]" />
      <div className="absolute top-13 left-1/2 aspect-square w-[min(88%,38rem)] -translate-x-1/2 rounded-full border border-dashed border-white/35">
        {moments.map(({ time }, index) => (
          <span key={time} className="absolute inset-0 text-center text-xs font-semibold text-white/75 tabular-nums" style={{ rotate: `${angle(index)}deg` }}>
            <span className="block -translate-y-10">{time.split(" ")[0]}</span>
          </span>
        ))}
        <span className="absolute inset-0 -rotate-45 transition-[rotate] duration-500 live:rotate-45 live:duration-[2800ms] live:ease-day">
          <span className="absolute -top-3 left-1/2 size-6 -translate-x-1/2 rounded-full bg-amber-200 shadow-[0_0_1.75rem_0.5rem_#fbbf2499]" />
        </span>
      </div>
      <PhoneFrame className="absolute top-26 left-1/2 h-80 w-50 -translate-x-1/2 rounded-[1.75rem] border-[6px]">
        <div className="transition-transform duration-500 live:-translate-y-[83.3333%] live:duration-[2800ms] live:ease-day">
          {screens.map((screen, index) => (
            <div key={moments[index].feature} className="h-80 overflow-hidden">
              <p className="border-b border-(--app-border) bg-(--app-card) py-2 text-center text-xs font-bold">{moments[index].feature}</p>
              <div className="w-78 origin-top-left scale-[0.6] space-y-3 p-3.5">{screen}</div>
            </div>
          ))}
        </div>
      </PhoneFrame>
    </>
  );
}

function Blank({ children }: { children: ReactNode }) {
  return (
    <span className="inline-block rounded-full bg-pink-200/80 px-2 text-[0.85em] font-semibold whitespace-nowrap text-pink-800 dark:bg-pink-500/20 dark:text-pink-300">
      {children}
    </span>
  );
}

/** The stylist's words, then the text they turn into, then the answer. */
export function TextsScene() {
  return (
    <div className="absolute inset-x-6 top-6 text-[15px] leading-6 sm:inset-x-8">
      <p className="rounded-2xl border border-border bg-background p-3.5 shadow-lg shadow-black/5 translate-y-18 transition duration-500 live:translate-y-0 live:scale-95 live:opacity-60">
        Hi <Blank>Client first name</Blank>! You’re booked for <Blank>Appointment date</Blank> at <Blank>Appointment time</Blank> ✨
      </p>
      <p className="relative mt-3 ml-auto w-fit max-w-[86%] origin-bottom-right scale-0 rounded-2xl rounded-br-sm bg-blendiq-sms px-3.5 py-2.5 text-white opacity-0 transition duration-200 live:scale-100 live:opacity-100 live:delay-150 live:duration-500 live:ease-pop">
        Hi Dana! You’re booked for Tuesday, Jan. 12th at 10:00 AM ✨
      </p>
      <p className="relative mt-2.5 w-fit origin-bottom-left scale-0 rounded-2xl rounded-bl-sm border border-border bg-background px-3.5 py-2.5 opacity-0 transition duration-200 live:scale-100 live:opacity-100 live:delay-700 live:duration-500 live:ease-pop">
        {/* Dana types first. */}
        <span className="absolute inset-y-0 left-4 flex items-center gap-1 transition-opacity duration-150 live:opacity-0 live:delay-[1700ms]">
          {[0, 1, 2].map((dot) => (
            <span key={dot} className="size-2 rounded-full bg-muted-foreground/70 live:animate-demo-dot" style={{ animationDelay: `${700 + dot * 130}ms` }} />
          ))}
        </span>
        <span className="opacity-0 transition-opacity duration-150 live:opacity-100 live:delay-[1750ms] live:duration-300">Yay, can’t wait! 💕</span>
      </p>
    </div>
  );
}

const [low, desired, high] = [5, 6, 8];
const mix = mixLevels(low, desired, high, 60);

/** The two levels on the shelf rise, and the one they make rises highest. */
export function LevelsScene() {
  return (
    <>
      <p className="absolute inset-x-0 top-7 text-center text-lg font-extrabold tracking-tight">
        <span className="inline-block translate-y-3 opacity-0 transition duration-200 live:translate-y-0 live:opacity-100 live:delay-500 live:duration-500 live:ease-pop">
          {mix.lowGrams} g of {low} + {mix.highGrams} g of {high} = a {desired}
        </span>
      </p>
      <div className="absolute inset-x-6 top-20 bottom-0 flex overflow-hidden sm:inset-x-8">
        {hairLevels.map(({ level, color, text }, index) => (
          <span
            key={level}
            className={cn(
              "blendiq-strands flex-1 rounded-t-lg pt-3 text-center font-extrabold transition-[translate] duration-300 live:duration-700 live:ease-pop",
              level === desired ? "translate-y-[34%] live:translate-y-3"
                : level === low || level === high ? "translate-y-[34%] live:translate-y-[20%]"
                : "translate-y-[34%] live:translate-y-[62%]",
            )}
            style={{ backgroundColor: color, color: text, transitionDelay: `${index * 35}ms` }}
          >
            {level}
          </span>
        ))}
      </div>
    </>
  );
}

const demoAccent = "bg-[hsl(var(--demo-hue)_85%_46%)]";
const skeleton = "block rounded-full bg-[#e3e0e6]";

/** One number, the hue, moves from pink to blue. The slider and everything in the accent color follow it. */
export function BookingScene() {
  return (
    <div className="absolute inset-0 transition-[--demo-hue] duration-500 [--demo-hue:335] live:duration-[2000ms] live:[--demo-hue:215]">
      <div className={cn("absolute inset-0 opacity-15 dark:opacity-25", demoAccent)} />
      <div className="absolute top-7 -bottom-6 left-6 w-[min(30rem,calc(100%-3rem))] overflow-hidden rounded-2xl border border-black/10 bg-[#f6f5f7] text-[#1d1b20] shadow-xl shadow-black/15 sm:left-8">
        <p className="flex items-center gap-2 border-b border-[#e3e0e6] bg-white px-4 py-2.5 text-xs">
          <Lock className="size-3.5 text-[#625e68]" />blendiqbooking.com/<b className="-ml-2">maya-brooks</b>
        </p>
        <div className="flex gap-3 p-5 sm:gap-4">
          <span className={cn("grid size-14 shrink-0 place-items-center rounded-full text-lg font-semibold text-white", demoAccent)}>MB</span>
          <div className="min-w-0 flex-1">
            <p className="text-2xl leading-tight font-semibold tracking-tight">Maya Brooks</p>
            <p className="text-sm text-[#625e68]">A fresh look starts here.</p>
            <span className={cn("mt-4 inline-flex min-h-10 items-center rounded-[10px] px-3 text-sm font-semibold whitespace-nowrap text-white sm:px-4", demoAccent)}>Book an appointment</span>
          </div>
        </div>
        <div className="space-y-2.5 px-5"><span className={cn(skeleton, "h-2.5 w-4/5")} /><span className={cn(skeleton, "h-2.5 w-3/5")} /></div>
      </div>
      <div className="absolute top-14 right-8 hidden w-46 rotate-6 rounded-3xl border-[6px] border-black bg-[#f6f5f7] p-3 text-xs font-semibold text-[#1d1b20] shadow-2xl transition-[rotate,translate] duration-500 @lg:block live:-translate-y-2 live:rotate-2 live:ease-pop">
        <p className="mb-2 font-bold">Available times</p>
        <div className="grid grid-cols-2 gap-1.5">
          {["10:00", "11:00", "1:30", "3:00"].map((time, index) => (
            <span key={time} className={cn("grid min-h-9 place-items-center rounded-lg", index === 1 ? cn("text-white", demoAccent) : "bg-white")}>{time}</span>
          ))}
        </div>
        <span className={cn("relative mt-3 grid min-h-9 place-items-center overflow-hidden rounded-lg text-white", demoAccent)}>
          <span className="transition duration-200 live:-translate-y-4 live:opacity-0 live:delay-[1500ms]">Request</span>
          <span className="absolute flex translate-y-4 items-center gap-1 opacity-0 transition duration-200 live:translate-y-0 live:opacity-100 live:delay-[1550ms]"><Check className="size-3.5" />Requested</span>
        </span>
      </div>
      <div className="absolute bottom-6 left-1/2 w-60 -translate-x-1/2 rounded-full bg-white p-2.5 shadow-xl shadow-black/20 @lg:left-[21rem]">
        <span className="relative block h-3 rounded-full" style={{ background: spectrum }}>
          <span className={cn("absolute top-1/2 left-[calc(0.9375rem+(100%-1.875rem)*var(--demo-hue)/360)] size-6 -translate-1/2 rounded-full border-[3px] border-white shadow-md", demoAccent)}>
            <MousePointer2 className="absolute top-3 left-3 size-5 fill-black text-white" />
          </span>
        </span>
      </div>
    </div>
  );
}

const appBooked = "border-(--app-accent) bg-(--app-selected)";
const appDone = "border-(--app-success) bg-(--app-success-soft)";
const appBusy = "border-(--app-muted) bg-(--app-idle)";
const columns = [
  { name: "You", visits: [[4, 21, "Eli", "Haircut", appDone], [34, 30, "Priya", "Root touch-up", appBooked]] },
  { name: "Sam", visits: [[4, 22, "Maya", "", appDone], [30, 34, "Alexandra", "", appBooked], [68, 26, "Jo", "", appBooked]] },
  { name: "Rae", visits: [[56, 38, "Uma", "", appBooked]] },
  { name: "Bea", visits: [[16, 44, "Busy", "", appBusy], [74, 22, "Busy", "", appBusy]] },
] as const;
const visitClass = "absolute inset-x-1.5 truncate rounded-[5px] border-l-[3px] px-1.5 py-1 font-semibold";
const popIn = "scale-50 opacity-0 transition duration-200 live:scale-100 live:opacity-100 live:duration-500 live:ease-pop";

/** A client books a stylist who works alone. Then the book makes room for a team, and the front desk books Rae. */
export function TeamScene() {
  return (
    <>
      <div className="absolute top-5 left-6 grid grid-cols-2 rounded-full border border-border bg-background p-1 text-xs font-bold sm:left-8">
        <span className="absolute inset-y-1 left-1 w-[calc(50%-0.25rem)] rounded-full bg-foreground transition-[translate] duration-300 live:translate-x-full live:delay-[1300ms] live:duration-500" />
        <span className="relative flex items-center justify-center gap-1.5 px-3.5 py-1.5 text-background transition-colors duration-300 live:text-muted-foreground live:delay-[1400ms]">
          <User className="size-3.5" />Just you
        </span>
        <span className="relative flex items-center justify-center gap-1.5 px-3.5 py-1.5 text-muted-foreground transition-colors duration-300 live:text-background live:delay-[1400ms]">
          <Users className="size-3.5" />Whole salon
        </span>
      </div>
      <div className="blendiq-app absolute top-18 right-6 -bottom-4 left-6 grid grid-cols-[1fr_0fr_0fr_0fr] rounded-2xl border border-(--app-border) text-xs shadow-xl shadow-black/10 transition-[grid-template-columns] duration-500 sm:right-8 sm:left-8 live:grid-cols-[1fr_1fr_1fr_1fr] live:delay-[1300ms] live:duration-700">
        {columns.map(({ name, visits }) => (
          <div
            key={name}
            className={cn(
              "flex min-w-0 flex-col overflow-hidden",
              name !== "You" && "border-(--app-border) opacity-0 transition-opacity duration-200 live:border-l live:opacity-100 live:delay-[1450ms] live:duration-500",
            )}
          >
            <p className="flex items-center gap-2 border-b border-(--app-border) p-2.5 font-bold sm:px-3.5">
              <span className="hidden size-6 shrink-0 place-items-center rounded-full bg-(--app-selected) text-[11px] text-(--app-on-selected) @md:grid">{name === "You" ? "J" : name[0]}</span>
              {name}
            </p>
            <div className="relative flex-1 bg-[linear-gradient(var(--app-border)_1px,transparent_1px)] bg-[size:100%_25%]">
              {visits.map(([top, height, client, service, tone]) => (
                <span key={top} className={cn(visitClass, tone)} style={{ top: `${top}%`, height: `${height}%` }}>
                  {client}<VisitDetail>{service}</VisitDetail>
                </span>
              ))}
              {name === "You" && (
                <span className={cn(visitClass, popIn, "top-[69%] h-[25%] live:delay-[250ms]", appBooked)}>Ivy<VisitDetail>Booked online</VisitDetail></span>
              )}
              {name === "Rae" && (
                <span className={cn(visitClass, popIn, "top-[12%] h-[36%] live:delay-[2750ms]", appBooked)}>Nia<VisitDetail>Gloss</VisitDetail></span>
              )}
            </div>
          </div>
        ))}
        <span className="absolute top-[42%] left-[62.5%] translate-x-32 translate-y-24 opacity-0 transition-[translate,opacity] duration-300 max-sm:translate-x-10 live:translate-0 live:opacity-100 live:delay-[1900ms] live:duration-[800ms]">
          <MousePointer2 className="size-6 fill-[#6d3fe0] text-white" />
          <span className="ml-4 flex items-center gap-1 rounded-full bg-[#6d3fe0] px-2.5 py-1 font-semibold whitespace-nowrap text-white">
            <ConciergeBell className="size-3.5" />Front desk
          </span>
        </span>
      </div>
    </>
  );
}

/** What a visit is for. Where four columns are too narrow for it, it goes once the team is there. */
function VisitDetail({ children }: { children: string }) {
  return (
    <span className="block truncate font-normal text-(--app-muted) transition-opacity duration-300 @max-md:live:opacity-0 @max-md:live:delay-[1300ms]">
      {children}
    </span>
  );
}

/** The bell hops back from Tuesday's appointment to the day the reminder goes out. */
export function RemindersScene() {
  return (
    <div className="absolute inset-0 translate-y-13 transition-[translate] duration-500 live:translate-y-0">
      <div className="absolute inset-x-6 top-7 grid grid-cols-6 gap-1.5 sm:inset-x-8">
        {reminderDays.map(({ weekday, date }, index) => (
          <span
            key={weekday}
            className={cn(
              "flex h-24 flex-col items-center rounded-xl pt-2.5 text-xs transition-colors duration-300",
              index === reminderDays.length - 1 ? "bg-foreground text-background" : "bg-background/70",
              index === 3 && "live:bg-primary live:text-primary-foreground live:delay-500",
            )}
          >
            {weekday}<b className="text-lg leading-tight tabular-nums">{date}</b>
            {index === reminderDays.length - 1 && <Scissors className="mt-1.5 size-4" />}
          </span>
        ))}
      </div>
      <div className="absolute inset-x-6 top-26 grid grid-cols-6 gap-1.5 sm:inset-x-8">
        <span className="col-start-6 transition-[translate] duration-300 live:-translate-x-[calc(200%+0.75rem)] live:duration-600 live:ease-in-out">
          <span className="block live:animate-demo-hop">
            <span className="mx-auto grid size-11 place-items-center rounded-full bg-amber-300 text-amber-950 shadow-lg shadow-black/20 live:animate-demo-ring">
              <BellRing className="size-5" />
            </span>
          </span>
        </span>
      </div>
      <p className="absolute inset-x-6 top-41 origin-top translate-y-4 scale-90 rounded-2xl bg-blendiq-sms px-3.5 py-2.5 text-[15px] leading-6 text-white opacity-0 transition duration-200 sm:inset-x-8 live:translate-y-0 live:scale-100 live:opacity-100 live:delay-700 live:duration-500 live:ease-pop">
        Reminder: You have an upcoming appointment with Maya on Tuesday, Jan. 12th at 10:00 AM
      </p>
    </div>
  );
}

const sceneShelf = ["5n", "6n", "20vol"].map(productOf);
const [dana] = colorVisits;
const usedStock = takeFormula(openingStock, dana.formula);

/** Dana checks out, her color comes off the shelf, and what's running low goes on the list. */
export function BackbarScene() {
  return (
    <div className="absolute inset-0 translate-y-6 transition-[translate] duration-500 live:translate-y-0">
      <p className={cn("absolute inset-x-0 top-3 z-1 mx-auto flex w-fit items-center gap-2 rounded-full bg-foreground px-4 py-2 text-sm font-semibold text-background shadow-lg shadow-black/15", popIn)}>
        <Check className="size-4" />Dana checked out
      </p>
      <BackbarShelf products={sceneShelf} stock={openingStock} live={usedStock} className="absolute inset-x-6 top-7 grid-cols-3 sm:inset-x-8" />
      <p className={cn("absolute inset-x-6 bottom-2 flex origin-bottom items-center gap-2.5 rounded-2xl border border-border bg-background px-4 py-2.5 text-[15px] font-semibold shadow-xl shadow-black/10 sm:inset-x-8 live:delay-[1500ms]", popIn)}>
        <ListTodo className="size-5 shrink-0 text-primary" />
        <span className="flex-1">5 neutral</span>
        <span className="text-sm font-normal text-muted-foreground">On your list</span>
      </p>
    </div>
  );
}

const lastVisits = visitsToday.slice(2);
const homeAlready = visitsToday.slice(0, 2).map(({ client }) => client);
const afternoon = monthSoFar(homeAlready, []);
const evening = monthSoFar(visitsToday.map(({ client }) => client), []);
const barHeight = (amount: number) => `${(amount / 560) * 100}%`;

/** The last two clients check out. Today's bar grows and January's profit rolls up. */
export function FinanceScene() {
  return (
    <>
      <div className="absolute inset-0 bg-[radial-gradient(60%_90%_at_100%_100%,#14b8a655,transparent)]" />
      <div className="absolute top-6 left-6 sm:left-8">
        <p className="text-sm font-semibold text-white/75">Net profit, January</p>
        <RollingAmount amount={afternoon.profit} live={evening.profit} className="text-[2.75rem] leading-[1.15] font-extrabold tracking-[-0.04em] text-[#5eead4] @lg:text-6xl @lg:leading-[1.15]" />
      </div>
      <div className="absolute inset-x-6 bottom-0 grid h-22 grid-cols-12 items-end gap-1.5 sm:inset-x-8 @lg:h-38 @lg:gap-3">
        {afternoon.days.map(({ day, income, expenses }) => (
          <span key={day} className="flex h-full items-end gap-0.5 @lg:gap-1">
            <span className="flex h-full flex-1 flex-col justify-end overflow-hidden rounded-t-[3px]">
              {day === afternoon.days.length && [...lastVisits].reverse().map((visit, index) => (
                <span
                  key={visit.client}
                  className={cn("h-0 bg-[#99f6e4] transition-[height] duration-300 live:h-(--grow) live:duration-700 live:ease-out", index ? "live:delay-300" : "live:delay-[1000ms]")}
                  style={{ "--grow": barHeight(incomeFrom(visit)) } as CSSProperties}
                />
              ))}
              <span className={cn("rounded-t-[3px] bg-[#5eead4]", day === afternoon.days.length && "live:rounded-none")} style={{ height: barHeight(income) }} />
            </span>
            <span className="flex-1 rounded-t-[3px] bg-[#fda4af]" style={{ height: barHeight(expenses) }} />
          </span>
        ))}
      </div>
      <div className="absolute top-27 right-16 space-y-2 text-sm font-semibold @lg:top-7 @lg:right-8">
        {lastVisits.map((visit, index) => (
          <p key={visit.client} className={cn("ml-auto flex w-fit origin-right items-center gap-2 rounded-full bg-white py-1.5 pr-3.5 pl-2 text-[#0c2724] shadow-lg shadow-black/25", popIn, index ? "live:delay-[850ms]" : "live:delay-150")}>
            <span className="grid size-6 place-items-center rounded-full bg-[#0f766e] text-white"><Check className="size-3.5" /></span>
            {visit.client.split(" ")[0]}
            <span className="tabular-nums">+{dollars(incomeFrom(visit))}</span>
          </p>
        ))}
        <p className={cn("ml-auto hidden w-fit origin-right items-center gap-2 rounded-full border border-white/25 bg-[#0c2724] px-3.5 py-1.5 @lg:flex", popIn, "live:delay-[1600ms]")}>
          <PiggyBank className="size-4.5 text-[#5eead4]" />
          Set aside for taxes <span className="tabular-nums">{dollars(setAside(evening.profit, 20))}</span>
        </p>
      </div>
    </>
  );
}

/** Where the pieces of paper land around the reward, in rem, and their colors. */
const confetti = [
  [-7, -5, "#fcd34d"], [-4.5, -7.5, "#ffffff"], [-1.5, -8.5, "#f9a8d4"], [1.5, -7, "#5eead4"],
  [-8.5, -1.5, "#f9a8d4"], [-6.5, 2.5, "#5eead4"], [2.5, -3.5, "#fcd34d"], [-3, 3.5, "#ffffff"],
] as const;

/** The ninth visit is stamped on, the card is full, and the next blowout is free. */
export function PunchCardScene() {
  return (
    <>
      <div className="absolute inset-0 bg-[radial-gradient(70%_90%_at_100%_0%,#f472b680,transparent)]" />
      <div className="absolute inset-x-6 top-8 mx-auto max-w-84 -rotate-5 transition-[rotate,translate] duration-500 sm:inset-x-8 live:-translate-y-5.5 live:-rotate-1 live:ease-pop">
        <PunchCardFace card={blowoutCard} filled={8} live={9} className="[--place:3.25rem]" />
        {confetti.map(([x, y, color], index) => (
          <span
            key={color + x}
            className={cn(
              "absolute right-10 bottom-10 h-2.5 w-1.5 rounded-[2px] opacity-0 transition-[translate,rotate,opacity] duration-0",
              "live:translate-x-(--x) live:translate-y-(--y) live:rotate-(--turn) live:opacity-100 live:delay-[1000ms] live:duration-700 live:ease-out",
            )}
            style={{ backgroundColor: color, "--x": `${x}rem`, "--y": `${y}rem`, "--turn": `${index * 65 + 40}deg` } as CSSProperties}
          />
        ))}
      </div>
      <p className={cn("absolute inset-x-6 bottom-3 mx-auto flex max-w-84 origin-bottom items-center gap-2.5 rounded-2xl bg-white px-4 py-2.5 text-[15px] font-semibold text-[#2b1420] shadow-xl shadow-black/30 sm:inset-x-8 live:delay-[1500ms]", popIn)}>
        <Gift className="size-5 shrink-0 text-[#d4276d]" />
        <span className="flex-1">Chloe’s next blowout</span>
        <s className="text-sm font-normal text-[#2b1420]/70">$60</s>Free
      </p>
    </>
  );
}

/** The scene's own timing, in milliseconds. */
const playedFrom = (start: number, step: number, marks: readonly Mark[]) => marks.map((mark, index) => ({ ...mark, delay: start + index * step }));
const paintedNails = playedFrom(100, 170, [nails.thumb, nails.index, nails.middle, nails.ring, nails.pinky]);
const markedLashes = playedFrom(500, 110, lashZones.flat());
const signedWaiver = [...playedFrom(1300, 0, [photosAllowed]), ...playedFrom(1600, 250, [...danaSigns, ...mayaSigns])];
const sheetClass = "absolute w-60 rounded-lg shadow-xl ring-1 shadow-black/20 ring-black/5 transition-[rotate,translate] duration-500 live:ease-pop";

/** Five nails are painted, the lash lengths go on, and Dana and Maya sign. */
export function ServiceMapScene() {
  return (
    <>
      <div className="absolute inset-0 bg-[radial-gradient(60%_90%_at_100%_100%,#a78bfa55,transparent)]" />
      <ServiceMapSheet isScene view="left-eye" marks={markedLashes} className={cn(sheetClass, "-top-9 left-1/2 hidden -translate-x-1/2 rotate-2 @2xl:block live:translate-y-1 live:rotate-1")} />
      <ServiceMapSheet isScene view="waiver" marks={signedWaiver} className={cn(sheetClass, "right-6 bottom-5 rotate-5 @max-md:-right-16 sm:right-8 live:-translate-y-1 live:rotate-3")} />
      <ServiceMapSheet isScene view="left-hand" marks={paintedNails} className={cn(sheetClass, "top-7 left-6 -rotate-5 sm:left-8 live:-translate-y-1 live:-rotate-3")} />
      <p className={cn("absolute inset-x-0 bottom-4 mx-auto flex w-fit items-center gap-2 rounded-full bg-foreground px-4 py-2 text-sm font-semibold text-background shadow-lg shadow-black/25 live:delay-[2600ms]", popIn)}>
        <Check className="size-4" />Saved to Dana
      </p>
    </>
  );
}

const fan = ["Pretty n’ Plum", "Cowboy Copper", "Ginger Snap", "Honey Drizzle", "Milk Tea"].map(formulaNamed);
const picked = fan[2];

/** A color chart fans out, one swatch comes up, and there's what to weigh for it. */
export function FormulaScene() {
  return (
    <>
      <div className="absolute inset-0 bg-[radial-gradient(70%_80%_at_50%_100%,#f0864a55,transparent)]" />
      <div className="absolute inset-x-0 bottom-12 h-54 transition-[translate] duration-500 [--step:5deg] live:-translate-y-1 live:[--step:15deg]">
        {fan.map((formula, index) => (
          <span
            key={formula.name}
            className={cn("absolute top-0 left-1/2 -ml-12 h-54 w-24 origin-[50%_118%] transition-[rotate] duration-500 live:duration-700 live:ease-pop", formula === picked && "z-1")}
            style={{ rotate: `calc(var(--step) * ${index - 2})` }}
          >
            <ChartSwatch
              name={formula.name}
              color={formulaColor(formula)}
              className={cn("h-full", formula === picked && "transition-[translate] duration-300 live:-translate-y-6 live:delay-500 live:duration-500 live:ease-pop")}
            />
          </span>
        ))}
      </div>
      <p className={cn("absolute inset-x-6 bottom-3 z-2 mx-auto flex max-w-84 origin-bottom items-center gap-2.5 rounded-2xl border border-border bg-background px-4 py-2.5 text-[15px] font-semibold shadow-xl shadow-black/15 sm:inset-x-8 live:delay-[950ms]", popIn)}>
        <FlaskConical className="size-5 shrink-0 text-primary" />
        <span className="flex-1">{picked.name}</span>
        <span className="text-sm font-normal text-muted-foreground tabular-nums">{weigh(picked, 60).map(({ grams }) => `${grams} g`).join(" + ")}</span>
      </p>
    </>
  );
}

const printClass = "absolute hidden w-32 rounded-[4px] bg-white p-2 pb-1.5 text-center text-xs font-bold text-[#33241a] shadow-xl shadow-black/40 transition-[rotate,translate] duration-500 @2xl:block live:duration-700 live:ease-pop";

/** Dana sits down, and her card comes up out of the box with everything on it. */
export function ClientVaultScene() {
  return (
    <>
      <div className="absolute inset-0 bg-[radial-gradient(60%_90%_at_50%_100%,#5b8def66,transparent)]" />
      <p className="absolute bottom-8 left-8 hidden w-44 translate-y-22 rotate-3 rounded-[3px] bg-[#fde58a] p-4 pb-6 text-[15px] leading-snug font-semibold text-[#3c2f0a] shadow-xl shadow-black/35 transition-[rotate,translate] duration-500 @2xl:block live:-translate-y-6 live:-rotate-4 live:delay-300 live:duration-700 live:ease-pop">
        Sensitive at the hairline. Start at the back!
      </p>
      <span className={cn(printClass, "right-22 bottom-4 translate-y-26 -rotate-3 live:-translate-y-18 live:-rotate-8 live:delay-[450ms]")}>
        <Image src={glossBefore} alt="" sizes="8rem" className="mb-1 h-28 w-full object-cover" />Before
      </span>
      <span className={cn(printClass, "right-8 bottom-0 translate-y-24 rotate-4 live:-translate-y-6 live:rotate-6 live:delay-[600ms]")}>
        <Image src={glossAfter} alt="" sizes="8rem" className="mb-1 h-28 w-full object-cover" />After
      </span>
      <div className="absolute inset-x-6 inset-y-0 mx-auto max-w-88 sm:inset-x-8">
        <div className={cn(boxInsideClass, "h-28")} />
        {["Amara Whitfield", "Bella Moreno", "Chloe Anders"].map((name, index) => (
          <PaperCard
            key={name}
            place={index}
            tab={name}
            className="absolute inset-x-3 transition-[translate] duration-500 live:translate-y-(--down)"
            style={{ top: `${2.25 + index * 2.375}rem`, "--down": `${(2 - index) * 0.6}rem` } as CSSProperties}
          />
        ))}
        <PaperCard
          place={3}
          tab="Dana Kowalski"
          tabClassName="live:border-[#d4276d] live:bg-[#d4276d] live:text-white"
          className="absolute inset-x-3 top-37.5 transition-[translate,rotate] duration-500 live:-translate-y-32 live:-rotate-1 live:duration-700 live:ease-pop"
        >
          <span className="flex gap-4 p-4">
            <HairSwatch color={hairLevels[4].color} className="h-28 w-22 shrink-0 rounded-lg" />
            <span className="min-w-0 flex-1 text-sm">
              <b className="block text-base">Root touch-up</b>
              <span className="text-[#33241a]/70">December 1</span>
              {dana.formula.map(([id, amount]) => (
                <span key={id} className="mt-1 flex items-center gap-2 border-t border-[#33241a]/10 pt-1">
                  <span className="size-3 rounded-full" style={{ backgroundColor: productOf(id).color }} />
                  <span className="flex-1 truncate">{productOf(id).name.replace(" developer", "")}</span>
                  <b>{amount} g</b>
                </span>
              ))}
            </span>
          </span>
        </PaperCard>
        <BoxFront className="grid h-19 place-items-center rounded-b-none px-6">
          <span className="flex h-11 w-full items-center gap-2 rounded-lg bg-[#fffaf1] px-3 text-[15px] text-[#33241a] ring-3 ring-[#e8c987]">
            <Search className="size-4" />
            <span className="grid *:col-start-1 *:row-start-1">
              <span className="opacity-65 transition-opacity duration-150 live:opacity-0">Search clients</span>
              <span className="opacity-0 transition-opacity duration-150 live:opacity-100">Dana</span>
            </span>
          </span>
        </BoxFront>
      </div>
    </>
  );
}
