"use client";

import { useState, type CSSProperties } from "react";
import { ArrowRight, Check, Lock, MapPin, Phone } from "lucide-react";
import { cn } from "@/lib/utils";
import AccentColorBar, { accentFromHue } from "./accent-color-bar";

/** The booking site's light and dark themes. A stylist picks one, whatever the visitor's device uses. */
const themes = {
  Light: { background: "#f6f5f7", foreground: "#1d1b20", card: "#ffffff", border: "#e3e0e6", muted: "#625e68", soft: "#e9e7eb" },
  Dark: { background: "#111013", foreground: "#faf9fb", card: "#1d1c20", border: "#37353b", muted: "#b9b6c0", soft: "#2a282e" },
};
type ThemeName = keyof typeof themes;

const services = [
  { name: "Signature haircut", length: "1 hour", price: "$85" },
  { name: "Lived-in color", length: "2 hours", price: "$180" },
  { name: "Wash & blowout", length: "30 minutes", price: "$45" },
];
const times = ["10:00 AM", "11:00 AM", "1:30 PM", "3:00 PM"];

const siteClass =
  "bg-(--site-background) font-[Inter,ui-sans-serif,system-ui,sans-serif] text-(--site-foreground) transition-colors duration-300";
const siteCardClass = "border border-(--site-border) bg-(--site-card)";

export default function BookingPageDemo() {
  const [hue, setHue] = useState(335);
  const [theme, setTheme] = useState<ThemeName>("Light");
  const accent = accentFromHue(hue);
  const style = {
    "--site-accent": accent.color,
    "--site-on-accent": accent.label,
    ...Object.fromEntries(Object.entries(themes[theme]).map(([name, color]) => [`--site-${name}`, color])),
  } as CSSProperties;

  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-x-16 gap-y-7">
        <div data-reveal>
          <h2 id="booking-page-title" className="blendiq-heading max-w-2xl">Your booking page, in your colors</h2>
          <p className="mt-5 max-w-xl text-lg leading-8 text-pretty text-muted-foreground">
            Put one link in your bio. Clients pick a service, see your real openings and send a request, no account
            needed. Slide the bar to try a color.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-x-6 gap-y-4">
          <AccentColorBar hue={hue} onChange={setHue} />
          <div role="group" aria-label="Page theme" className="flex rounded-full bg-muted p-1">
            {(Object.keys(themes) as ThemeName[]).map((name) => (
              <button
                key={name}
                type="button"
                aria-pressed={theme === name}
                onClick={() => setTheme(name)}
                className={cn(
                  "min-h-10 cursor-pointer rounded-full px-5 text-sm font-semibold transition-colors",
                  theme === name ? "bg-foreground text-background" : "text-muted-foreground hover:text-foreground",
                )}
              >
                {name}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div data-reveal style={style} className="mt-10 grid grid-cols-1 gap-7 [--reveal-delay:100ms] lg:mt-12 lg:grid-cols-[minmax(0,1fr)_19.5rem]">
        <ProfilePicture />
        <BookingSteps />
      </div>
    </>
  );
}

function ProfilePicture() {
  return (
    <div
      role="img"
      aria-label="Maya Brooks’s booking page at blendiqbooking.com/maya-brooks, with an introduction, a button to book and contact details."
      data-snow="card"
      className="flex flex-col overflow-hidden rounded-3xl border border-border shadow-2xl shadow-black/10 dark:shadow-black/40"
    >
      <p className="flex items-center gap-2.5 border-b border-border bg-muted px-5 py-3 text-sm">
        <Lock className="size-4 shrink-0 text-muted-foreground" />
        <span className="truncate">blendiqbooking.com/<b>maya-brooks</b></span>
      </p>
      <div className={cn(siteClass, "grid flex-1 content-center items-start gap-x-11 gap-y-10 p-6 sm:p-10 md:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2")}>
        <div>
          <span className="inline-block rounded-full bg-(--site-soft) px-3 py-1 text-[13px] font-semibold">Welcome to your stylist’s space</span>
          <span className="mt-8 grid size-26 place-items-center rounded-full bg-(--site-accent) text-3xl font-semibold text-(--site-on-accent)">MB</span>
          <p className="mt-6 text-4xl font-semibold tracking-tight sm:text-5xl">Maya Brooks</p>
          <p className="mt-3 text-(--site-muted)">A fresh look starts here.</p>
          <div className="mt-7 border-t border-(--site-border) pt-6 text-[15px] leading-7">
            <p className="font-semibold">About your stylist</p>
            <p className="text-(--site-muted)">Lived-in color and easy grow-outs. New clients welcome.</p>
          </div>
        </div>
        <div className={cn(siteCardClass, "rounded-2xl p-6 text-[15px] max-md:hidden lg:hidden xl:block")}>
          <p className="text-xl font-semibold tracking-tight">Let’s make it a good hair day.</p>
          <p className="mt-2.5 text-(--site-muted)">Choose a service and find a time that fits your schedule.</p>
          <p className="mt-5 flex min-h-12 items-center justify-between rounded-[10px] bg-(--site-accent) px-4 font-semibold text-(--site-on-accent)">
            Book an appointment
            <ArrowRight className="size-4.5" />
          </p>
          <div className="mt-6 space-y-3.5 border-t border-(--site-border) pt-5.5">
            <p className="font-semibold">Contact & location</p>
            <p className="flex items-center gap-3"><Phone className="size-4" />(512) 555-0148</p>
            <p className="flex items-center gap-3"><MapPin className="size-4" />Austin, TX</p>
          </div>
        </div>
      </div>
    </div>
  );
}

/** The client's side, shortened: a service, a time and the request. Nothing is sent. */
function BookingSteps() {
  const [service, setService] = useState(services[1]);
  const [time, setTime] = useState(times[1]);
  const [requested, setRequested] = useState(false);
  const optionClass = (selected: boolean) =>
    cn("cursor-pointer rounded-[10px] border-2 bg-(--site-card) transition-colors", selected ? "border-(--site-accent)" : "border-(--site-border)");

  return (
    <div className={cn(siteClass, "mx-auto flex min-h-[35.5rem] w-78 max-w-full flex-col rounded-[3rem] border-[10px] border-black px-4.5 pt-8 pb-6 text-sm leading-[1.4] shadow-2xl ring-1 shadow-black/20 ring-white/20")}>
      {requested ? (
        <div role="status" className="my-auto text-center motion-safe:animate-in motion-safe:fade-in">
          <span className="mx-auto grid size-16 place-items-center rounded-full bg-(--site-accent) text-(--site-on-accent)">
            <Check aria-hidden="true" className="size-8" />
          </span>
          <p className="mt-5 text-xl font-semibold tracking-tight">You’re one step closer.</p>
          <p className="mt-2.5 leading-6 text-(--site-muted)">
            {service.name} on Friday, Jan 15 at {time}. Maya will review your request and confirm it.
          </p>
          <button type="button" onClick={() => setRequested(false)} className={cn(siteCardClass, "mt-6 min-h-11 cursor-pointer rounded-[10px] px-5 font-semibold")}>
            Book another
          </button>
        </div>
      ) : (
        <>
          <p className="text-lg font-bold tracking-tight">Choose a service</p>
          <div role="group" aria-label="Service" className="mt-3.5 space-y-2">
            {services.map((option) => (
              <button
                key={option.name}
                type="button"
                aria-pressed={option === service}
                onClick={() => setService(option)}
                className={cn(optionClass(option === service), "flex min-h-16 w-full items-center justify-between gap-3 px-3.5 text-left")}
              >
                <span>
                  <span className="block font-semibold">{option.name}</span>
                  <span className="text-[13px] text-(--site-muted)">{option.length}</span>
                </span>
                <b>{option.price}</b>
              </button>
            ))}
          </div>
          <p className="mt-6 flex items-baseline justify-between text-[15px] font-bold">
            Available times
            <span className="text-[13px] font-normal text-(--site-muted)">Fri, Jan 15</span>
          </p>
          <div role="group" aria-label="Time" className="mt-2.5 grid grid-cols-2 gap-2">
            {times.map((option) => (
              <button
                key={option}
                type="button"
                aria-pressed={option === time}
                onClick={() => setTime(option)}
                className={cn(optionClass(option === time), "min-h-11 font-semibold", option === time && "bg-(--site-accent) text-(--site-on-accent)")}
              >
                {option}
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={() => setRequested(true)}
            className="mt-auto min-h-12 w-full cursor-pointer rounded-[10px] bg-(--site-accent) font-semibold text-(--site-on-accent)"
          >
            Request appointment
          </button>
        </>
      )}
    </div>
  );
}
