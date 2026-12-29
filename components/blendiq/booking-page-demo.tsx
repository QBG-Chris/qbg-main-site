"use client";

import { useRef, useState, type CSSProperties, type RefObject } from "react";
import Image from "next/image";
import { ArrowRight, Check, Heart, Lock, MapPin, Phone } from "lucide-react";
import { cn } from "@/lib/utils";
import AccentColorBar, { accentFromHue } from "./accent-color-bar";
import BeforeAfter from "./before-after";
import { bookingLooks, initialsOf, linkFromName, longestWord, lookFonts, type BookingLook } from "./booking-looks";
import "./booking-looks.css";
import blondeAfter from "@/public/blendiq/portfolio/blonde-after.webp";
import blondeBefore from "@/public/blendiq/portfolio/blonde-before.webp";
import copperAfter from "@/public/blendiq/portfolio/copper-after.webp";
import copperBefore from "@/public/blendiq/portfolio/copper-before.webp";
import glossAfter from "@/public/blendiq/portfolio/gloss-after.webp";
import glossBefore from "@/public/blendiq/portfolio/gloss-before.webp";
import blowoutPhoto from "@/public/blendiq/portfolio/menu-blowout.webp";
import colorPhoto from "@/public/blendiq/portfolio/menu-color.webp";
import cutPhoto from "@/public/blendiq/portfolio/menu-cut.webp";

/** The booking site's light and dark themes. A stylist picks one, whatever the visitor's device uses. */
const themes = ["Light", "Dark"] as const;
type ThemeName = (typeof themes)[number];

const services = [
  { name: "Lived-in color", length: "2 hours", price: "from $180", photo: colorPhoto, isMostLoved: true },
  { name: "Signature haircut", length: "1 hour", price: "$85", photo: cutPhoto },
  { name: "Wash & blowout", length: "30 minutes", price: "$45", photo: blowoutPhoto },
];
type Service = (typeof services)[number];

/** Swatches of hair, recolored, so nobody's real photos are here. */
const work = [
  { title: "Lived-in blonde", before: blondeBefore, after: blondeAfter, service: services[0] },
  { title: "Copper refresh", before: copperBefore, after: copperAfter, service: services[0] },
  { title: "Glossy brunette", before: glossBefore, after: glossAfter, service: services[2] },
];
type Work = (typeof work)[number];

const times = ["10:00 AM", "11:00 AM", "1:30 PM", "3:00 PM"];

const example = { name: "Maya Brooks", tagline: "A fresh look starts here." };

const mutedClass = "text-(--site-muted)";

export default function BookingPageDemo() {
  const [look, setLook] = useState<BookingLook>("editorial");
  const [hue, setHue] = useState(335);
  const [theme, setTheme] = useState<ThemeName>("Light");
  const [typed, setTyped] = useState({ name: "", tagline: "" });
  const [service, setService] = useState<Service>(services[0]);
  const [liked, setLiked] = useState<Work>();
  const [requested, setRequested] = useState(false);
  const phone = useRef<HTMLDivElement>(null);
  const accent = accentFromHue(hue);
  const name = typed.name.trim() || example.name;
  const tagline = typed.tagline.trim() || example.tagline;
  const site = {
    "data-look": look,
    "data-site-theme": theme,
    style: { "--site-accent": accent.color, "--site-on-accent": accent.label } as CSSProperties,
  };

  return (
    <div className={lookFonts}>
      <h3 className="blendiq-demo-heading">Your booking page, in your style</h3>
      <p className="mt-4 max-w-2xl text-lg leading-8 text-pretty text-muted-foreground">
        Put one link in your bio. Clients pick a service, see your real openings and send a request, no account needed.
        Choose a look, slide the bar to try a color, and type your name to see it as yours. Drag across a photo to see before
        and after.
      </p>

      <div role="group" aria-label="Look" className="mt-8 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        {bookingLooks.map((option) => (
          <button
            key={option.id}
            type="button"
            aria-pressed={look === option.id}
            onClick={() => setLook(option.id)}
            {...site}
            data-look={option.id}
            className={cn(
              "look-site min-h-20 cursor-pointer overflow-hidden rounded-2xl px-3 text-xl ring-1 ring-border",
              look === option.id ? "outline-3 outline-offset-3 outline-foreground" : "outline-offset-3",
            )}
          >
            <span className="look-heading">{option.name}</span>
          </button>
        ))}
      </div>

      <div className="mt-6 flex flex-wrap items-end gap-x-6 gap-y-5">
        <Field label="Your name" placeholder={example.name} maxLength={40} value={typed.name} onChange={(name) => setTyped({ ...typed, name })} />
        <Field label="Your tagline" placeholder={example.tagline} maxLength={100} value={typed.tagline} onChange={(tagline) => setTyped({ ...typed, tagline })} />
        <AccentColorBar hue={hue} onChange={setHue} />
        <div role="group" aria-label="Page theme" className="flex rounded-full bg-muted p-1">
          {themes.map((name) => (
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

      <div {...site} className="mt-9 grid grid-cols-1 gap-7 lg:grid-cols-[minmax(0,1fr)_19.5rem]">
        <div className="look-site flex min-w-0 flex-col overflow-hidden rounded-3xl border border-border shadow-2xl shadow-black/10 dark:shadow-black/40">
          <ProfilePicture name={name} tagline={tagline} />
          <RecentWork
            liked={liked}
            onBook={(photo) => {
              setLiked(photo);
              setService(photo.service);
              setRequested(false);
              // On a small screen the phone is below the photos, so show what the button did.
              if (phone.current && phone.current.getBoundingClientRect().top > window.innerHeight / 2) {
                const isStill = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
                phone.current.scrollIntoView({ behavior: isStill ? "instant" : "smooth", block: "center" });
              }
            }}
          />
          <p className={cn(mutedClass, "pb-6 text-center text-xs")}>Powered by <b>BlendIQ</b></p>
        </div>
        <BookingSteps
          phone={phone}
          firstName={name.split(/\s+/)[0]}
          service={service}
          onService={setService}
          liked={liked}
          requested={requested}
          onRequested={setRequested}
        />
      </div>
      <p className="mt-6 text-sm leading-6 text-muted-foreground">
        Every plan has Classic and Soft, your own wording, your logo and 6 portfolio photos. Plus has every look, and room for
        30 photos.
      </p>
    </div>
  );
}

function Field({ label, value, onChange, ...input }: {
  label: string;
  value: string;
  placeholder: string;
  maxLength: number;
  onChange: (value: string) => void;
}) {
  return (
    <label className="min-w-52 flex-1 text-sm font-semibold">
      {label}
      <input
        {...input}
        type="text"
        autoComplete="off"
        value={value}
        onChange={(event) => onChange(event.currentTarget.value)}
        className="mt-1.5 block min-h-12 w-full rounded-xl border border-input bg-background px-4 text-base font-normal text-foreground placeholder:text-muted-foreground"
      />
    </label>
  );
}

function ProfilePicture({ name, tagline }: { name: string; tagline: string }) {
  const link = linkFromName(name) || "your-name";
  return (
    <div
      role="img"
      aria-label={`${name}’s booking page at blendiqbooking.com/${link}, with the tagline “${tagline}”, an introduction, a button to book and contact details.`}
    >
      <p className="flex items-center gap-2.5 border-b border-border bg-muted px-5 py-3 font-sans text-sm text-foreground">
        <Lock className="size-4 shrink-0 text-muted-foreground" />
        <span className="truncate">blendiqbooking.com/<b>{link}</b></span>
      </p>
      <div>
        <p className="look-header px-6 py-4 text-lg sm:px-10"><span className="look-heading block truncate">{name}</span></p>
        <div className="grid items-start gap-x-11 gap-y-10 p-6 sm:p-10 md:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2">
          <div className="look-intro min-w-0">
            <span className="look-badge inline-block px-3 py-1 text-[13px] font-semibold">Welcome to your stylist’s space</span>
            <span className="look-photo look-heading mt-8 grid size-26 place-items-center text-3xl">{initialsOf(name)}</span>
            <p className="look-heading look-name mt-6" style={{ "--longest-word": longestWord(name) } as CSSProperties}>{name}</p>
            <p className={cn(mutedClass, "mt-3 wrap-anywhere")}>{tagline}</p>
            <div className="mt-7 border-t border-(--site-border) pt-6 text-[15px] leading-7">
              <p className="font-semibold">About your stylist</p>
              <p className={mutedClass}>Lived-in color and easy grow-outs. New clients welcome.</p>
            </div>
          </div>
          <div className="look-card p-6 text-[15px] max-md:hidden lg:hidden xl:block">
            <p className="look-heading text-xl text-balance">Let’s make it a good hair day.</p>
            <p className={cn(mutedClass, "mt-2.5")}>Choose a service and find a time that fits your schedule.</p>
            <p className="look-button mt-5 flex min-h-12 items-center justify-between px-4">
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
    </div>
  );
}

/** The stylist's portfolio. Each photo books the service that made it. */
function RecentWork({ liked, onBook }: { liked?: Work; onBook: (photo: Work) => void }) {
  return (
    <div className="mx-6 border-t border-(--site-border) pt-8 pb-10 sm:mx-10">
      <p className="look-heading text-2xl">Recent work</p>
      <ul className="mt-5 grid gap-5 sm:grid-cols-3">
        {work.map((photo) => (
          <li key={photo.title} className="look-card flex min-w-0 flex-col overflow-hidden max-sm:last:hidden">
            <BeforeAfter before={photo.before} after={photo.after} title={photo.title} className="aspect-4/5" />
            <div className="flex flex-1 flex-col p-4">
              <p className="font-semibold">{photo.title}</p>
              <p className={cn(mutedClass, "mt-0.5 mb-4 text-[13px]")}>{photo.service.name} · {photo.service.price}</p>
              <button
                type="button"
                aria-label={`Book this look: ${photo.title}`}
                aria-pressed={photo === liked}
                onClick={() => onBook(photo)}
                className="look-button mt-auto min-h-11 cursor-pointer px-2 text-sm"
              >
                {photo === liked ? "Chosen" : "Book this look"}
              </button>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** The client's side, shortened: a service, a time and the request. Nothing is sent. */
function BookingSteps({ phone, firstName, service, onService, liked, requested, onRequested }: {
  phone: RefObject<HTMLDivElement | null>;
  firstName: string;
  service: Service;
  onService: (service: Service) => void;
  /** The portfolio photo they're booking, which goes to the stylist with the request. */
  liked?: Work;
  requested: boolean;
  onRequested: (requested: boolean) => void;
}) {
  const [time, setTime] = useState(times[1]);

  return (
    <div ref={phone} className="look-site mx-auto flex min-h-[39rem] w-78 self-start lg:sticky lg:top-38 max-w-full flex-col rounded-[3rem] border-[10px] border-black px-4.5 pt-8 pb-6 text-sm leading-[1.4] shadow-2xl ring-1 shadow-black/20 ring-white/20">
      {requested ? (
        <div role="status" className="my-auto text-center motion-safe:animate-in motion-safe:fade-in">
          <span className="mx-auto grid size-16 place-items-center rounded-full bg-(--site-accent) text-(--site-on-accent)">
            <Check aria-hidden="true" className="size-8" />
          </span>
          <p className="look-heading mt-5 text-xl">You’re one step closer.</p>
          <p className="mt-2.5 leading-6 text-(--site-muted)">
            {service.name} on Friday, Jan 15 at {time}. {firstName} will review your request and confirm it.
            {liked && ` They’ll see that you liked “${liked.title}”.`}
          </p>
          <button type="button" onClick={() => onRequested(false)} className="look-option mt-6 min-h-11 cursor-pointer px-5 font-semibold">
            Book another
          </button>
        </div>
      ) : (
        <>
          {liked && (
            <p aria-live="polite" className="mb-5 flex items-center gap-3">
              <Image src={liked.after} alt="" sizes="3rem" className="h-14 w-11 rounded-md object-cover" />
              <span>
                <span className={cn(mutedClass, "block text-[13px]")}>You liked</span>
                <span className="font-semibold">{liked.title}</span>
              </span>
            </p>
          )}
          <p className="look-heading text-xl">Choose a service</p>
          <div role="group" aria-label="Service" className="mt-3.5 space-y-2">
            {services.map((option) => (
              <button
                key={option.name}
                type="button"
                aria-pressed={option === service}
                onClick={() => onService(option)}
                className="look-option flex min-h-16 w-full cursor-pointer items-center gap-3 p-2.5 pr-3.5 text-left"
              >
                <Image src={option.photo} alt="" sizes="4rem" className="look-thumb size-13 shrink-0 object-cover" />
                <span className="min-w-0 flex-1">
                  <span className="block font-semibold">{option.name}</span>
                  {option.isMostLoved && (
                    <span className="flex items-center gap-1 text-[13px] font-semibold">
                      <Heart aria-hidden="true" className="size-3 fill-(--site-accent) text-(--site-accent)" />
                      Most loved
                    </span>
                  )}
                  <span className="flex justify-between gap-2 text-[13px]">
                    <span className="text-(--site-muted)">{option.length}</span>
                    <b>{option.price}</b>
                  </span>
                </span>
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
                className="look-option look-time min-h-11 cursor-pointer font-semibold"
              >
                {option}
              </button>
            ))}
          </div>
          <div className="mt-auto pt-6">
            <button
              type="button"
              onClick={() => onRequested(true)}
              className="look-button min-h-12 w-full cursor-pointer"
            >
              Request appointment
            </button>
          </div>
        </>
      )}
    </div>
  );
}
