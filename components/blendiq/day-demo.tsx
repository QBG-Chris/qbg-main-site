"use client";

import { useRef, useState } from "react";
import { ArrowRight, House, Menu } from "lucide-react";
import { cn } from "@/lib/utils";
import { PhoneFrame } from "./app-ui";
import {
  AppointmentBookScreen, BackbarScreen, ClientVaultScreen, FinanceScreen, OnlineBookingScreen, WaitlistScreen,
} from "./day-screens";

const moments = [
  {
    time: "8:05 AM",
    feature: "Online Booking",
    title: "Requests, not DMs",
    text: "Clients choose a service and a time on your page, and can add an inspo photo or a selfie. The time is held for them, and nothing is confirmed until you approve it.",
  },
  {
    time: "9:00 AM",
    feature: "Appointment Book",
    title: "Your whole day on one timeline",
    text: "Switch between day, week and month. Block off lunch, book a repeating visit, and when you move someone, BlendIQ can text them the new time.",
  },
  {
    time: "10:00 AM",
    feature: "Client Vault",
    title: "Remember exactly what you mixed",
    text: "Formulas, notes, photos and past visits are saved to each client, so the root touch-up from six weeks ago is right there when they sit down.",
  },
  {
    time: "11:40 AM",
    feature: "Waitlist",
    title: "Fill the gap before lunch",
    text: "The 4:00 just canceled. BlendIQ looks through your waitlist for people who could take it, and you can text or book them on the spot.",
  },
  {
    time: "3:30 PM",
    feature: "Backbar Butler",
    title: "Know before you run out",
    text: "Keep track of color and retail with what each one costs you. Anything that drops to your low-stock number goes on the shopping list.",
  },
  {
    time: "6:00 PM",
    feature: "Finance Tracker",
    title: "Go home knowing what you made",
    text: "Finished appointments count as income by themselves. Add expenses like chair rent, see profit by service, and set some aside for taxes.",
  },
];

/** One working day in BlendIQ. Choosing a time shows what's on the stylist's phone. */
export default function DayDemo() {
  const [active, setActive] = useState(0);
  const [requestStep, setRequestStep] = useState(0);
  const [openingBooked, setOpeningBooked] = useState(false);
  const times = useRef<HTMLDivElement>(null);
  const moment = moments[active];
  const next = (active + 1) % moments.length;

  function show(index: number) {
    setActive(index);
    // On small screens the times are a row that scrolls sideways. Bring the chosen one to the start.
    const button = times.current?.children[index];
    if (times.current && button instanceof HTMLElement) times.current.scrollTo({ left: button.offsetLeft - 20 });
  }

  const screens = [
    <OnlineBookingScreen key="booking" step={requestStep} onNext={() => setRequestStep((step) => step + 1)} />,
    <AppointmentBookScreen key="book" />,
    <ClientVaultScreen key="vault" />,
    <WaitlistScreen key="waitlist" booked={openingBooked} onBook={() => setOpeningBooked(true)} />,
    <BackbarScreen key="backbar" />,
    <FinanceScreen key="finance" />,
  ];

  return (
    <div className="grid grid-cols-1 items-center gap-x-10 gap-y-9 md:grid-cols-2 xl:grid-cols-[19rem_minmax(0,1fr)_minmax(0,25rem)]">
      <div
        ref={times}
        role="group"
        aria-label="Time of day"
        className="relative -mx-5 flex gap-2 overflow-x-auto px-5 py-1 [scrollbar-width:none] motion-safe:scroll-smooth sm:-mx-8 sm:px-8 md:col-span-2 xl:col-span-1 xl:mx-0 xl:flex-col xl:gap-1.5 xl:overflow-visible xl:p-0"
      >
        {moments.map(({ time, feature }, index) => (
          <button
            key={feature}
            type="button"
            aria-pressed={index === active}
            onClick={() => show(index)}
            className={cn(
              "flex min-h-12 shrink-0 cursor-pointer items-center gap-3 rounded-2xl px-4 text-left whitespace-nowrap transition-colors xl:min-h-15 xl:gap-4 xl:px-5",
              index === active ? "bg-white text-[#1e131c]" : "bg-white/8 text-white/85 hover:bg-white/14 xl:bg-transparent",
            )}
          >
            <span className="text-sm font-medium tabular-nums xl:w-18">{time}</span>
            <span className="font-bold xl:text-lg">{feature}</span>
          </button>
        ))}
      </div>

      <PhoneFrame className="mx-auto h-[42.25rem] w-84 md:order-last xl:order-none">
        <p className="flex items-center gap-3.5 border-b border-(--app-border) bg-(--app-card) px-4.5 pt-6.5 pb-3.5 text-base font-bold">
          <Menu aria-hidden="true" className="size-5" />
          <span className="flex-1">{moment.feature}</span>
          <House aria-hidden="true" className="size-5" />
        </p>
        <div key={active} className="space-y-3 p-3.5 motion-safe:animate-in motion-safe:fade-in motion-safe:slide-in-from-bottom-2 motion-safe:duration-300">
          {screens[active]}
        </div>
      </PhoneFrame>

      <div className="max-md:row-start-2 md:self-center">
        <div aria-live="polite" className="max-md:min-h-44">
          <h3 className="text-3xl leading-[1.12] font-extrabold tracking-[-0.025em] text-balance xl:text-[2.5rem]">{moment.title}</h3>
          <p className="mt-4 text-lg leading-8 text-pretty text-white/75">{moment.text}</p>
        </div>
        <button
          type="button"
          onClick={() => show(next)}
          className="group mt-6 flex min-h-12 cursor-pointer items-center gap-2.5 rounded-full border border-white/25 px-5 font-semibold transition-colors hover:bg-white/10"
        >
          {next === 0 ? "Start the day again" : `Next: ${moments[next].time}`}
          <ArrowRight aria-hidden="true" className="size-4 transition-transform group-hover:translate-x-0.5" />
        </button>
      </div>
    </div>
  );
}
