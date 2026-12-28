"use client";

import { useState } from "react";
import { BellRing, Scissors } from "lucide-react";
import { cn } from "@/lib/utils";

/** The choices in the app, in its words. They're set for each client. */
const leadTimes = ["Same day", "1 day", "2 days", "3 days", "4 days", "5 days"];
/** The days before Dana's appointment, which is on the last one. */
export const reminderDays = [
  { weekday: "Thu", day: "Thursday", date: 7 },
  { weekday: "Fri", day: "Friday", date: 8 },
  { weekday: "Sat", day: "Saturday", date: 9 },
  { weekday: "Sun", day: "Sunday", date: 10 },
  { weekday: "Mon", day: "Monday", date: 11 },
  { weekday: "Tue", day: "Tuesday", date: 12 },
];
const visit = reminderDays.length - 1;

export default function ReminderTiming() {
  const [days, setDays] = useState(2);
  const sent = visit - days;

  return (
    <div className="grid grid-cols-1 items-center gap-x-16 gap-y-9 lg:grid-cols-2 xl:gap-x-20">
      <div>
        <h3 className="blendiq-demo-heading">Reminders on autopilot</h3>
        <p className="mt-4 max-w-lg text-lg leading-8 text-pretty text-muted-foreground">
          Choose how long before a visit each client hears from you. BlendIQ sends the text when that day comes, so it’s one
          less thing to remember.
        </p>
        <p id="reminder-timing-label" className="mt-7 font-bold">Remind Dana</p>
        <div role="group" aria-labelledby="reminder-timing-label" className="mt-3 flex flex-wrap gap-2">
          {leadTimes.map((label, index) => (
            <button
              key={label}
              type="button"
              aria-pressed={index === days}
              onClick={() => setDays(index)}
              className={cn(
                "min-h-11 cursor-pointer rounded-full border px-4 text-sm font-semibold transition-colors",
                index === days
                  ? "border-foreground bg-foreground text-background"
                  : "border-border bg-card text-card-foreground hover:bg-muted",
              )}
            >
              {label}
            </button>
          ))}
        </div>
        <p role="status" className="mt-5 text-muted-foreground">
          Dana’s appointment is on Tuesday, so the reminder goes out{" "}
          <strong className="text-foreground">{days ? reminderDays[sent].day : "that morning"}</strong>.
        </p>
      </div>

      <div aria-hidden="true" className="rounded-3xl border border-border bg-card p-4 text-card-foreground shadow-2xl shadow-black/5 sm:p-7 dark:shadow-black/40">
        <p className="font-bold">January</p>
        <div className="relative mt-4 grid grid-cols-6 gap-1.5 sm:gap-2.5">
          {reminderDays.map(({ weekday, date }, index) => (
            <div
              key={weekday}
              className={cn(
                "flex h-34 flex-col items-center rounded-2xl pt-3.5 text-sm transition-colors duration-300",
                index === visit ? "bg-foreground text-background" : index === sent ? "bg-primary text-primary-foreground" : "bg-muted",
              )}
            >
              {weekday}
              <b className="text-2xl leading-tight tabular-nums sm:text-3xl">{date}</b>
              {index === visit && <Scissors className="mt-1 size-4.5" />}
            </div>
          ))}
          {/* One step is a column and the gap after it. */}
          <div className="pointer-events-none absolute inset-x-0 -bottom-5 grid grid-cols-6 gap-1.5 [--gap:0.375rem] sm:gap-2.5 sm:[--gap:0.625rem]">
            <span
              className="transition-[translate] duration-500 ease-pop"
              style={{ translate: `calc(${sent} * (100% + var(--gap))) 0` }}
            >
              <span key={days} className="mx-auto grid size-11 animate-demo-ring place-items-center rounded-full bg-amber-300 text-amber-950 shadow-lg shadow-black/20 sm:size-13">
                <BellRing className="size-5 sm:size-6" />
              </span>
            </span>
          </div>
        </div>
        <p className="mt-10 text-center text-xs font-medium text-muted-foreground">Sent {reminderDays[sent].day}, Jan {reminderDays[sent].date}</p>
        <p className="mt-3 ml-auto w-fit max-w-[92%] rounded-2xl rounded-br-sm bg-blendiq-sms px-3.5 py-2.5 leading-6 text-white">
          Reminder: You have an upcoming appointment with Maya on Tuesday, Jan. 12th at 10:00 AM
        </p>
      </div>
    </div>
  );
}
