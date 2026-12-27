"use client";

import { useState } from "react";
import { cn } from "@/lib/utils";

/** The choices in the app, in its words. They're set for each client. */
const leadTimes = ["Same day", "1 day", "2 days", "3 days", "4 days", "5 days"];
/** Counting back from Dana's appointment on Tuesday. */
const sendDays = ["that morning", "Monday", "Sunday", "Saturday", "Friday", "Thursday"];

export default function ReminderTiming() {
  const [days, setDays] = useState(2);

  return (
    <div>
      <p id="reminder-timing-label" className="font-bold">Remind Dana</p>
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
      <p role="status" className="mt-4 text-muted-foreground">
        Dana’s appointment is on Tuesday, so the reminder goes out <strong className="text-foreground">{sendDays[days]}</strong>.
      </p>
    </div>
  );
}
