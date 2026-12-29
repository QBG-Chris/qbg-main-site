import type { ReactNode } from "react";
import { Check } from "lucide-react";
import { cn } from "@/lib/utils";
import { AppAvatar } from "./app-ui";

/** A visit to finish. Its button stays focusable once it's done, so keyboard users keep their place. */
export default function VisitRow({ initials, client, detail, isDone, done, onCheckOut, children }: {
  initials: string;
  client: string;
  detail: string;
  isDone: boolean;
  /** On the button once the visit is checked out. */
  done: string;
  onCheckOut: () => void;
  children?: ReactNode;
}) {
  return (
    <li className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 py-3.5 sm:grid-cols-[auto_minmax(0,1fr)_auto]">
      <AppAvatar className="row-span-2 max-sm:hidden">{initials}</AppAvatar>
      <div>
        <p className="font-bold">{client}</p>
        <p className="text-[13px] text-(--app-muted)">{detail}</p>
      </div>
      <button
        type="button"
        aria-disabled={isDone}
        aria-label={isDone ? `${client} is checked out, ${done}` : `Check out ${client}`}
        onClick={() => !isDone && onCheckOut()}
        className={cn(
          "flex min-h-11 w-27 items-center justify-center gap-1.5 rounded-[10px] text-[13px] font-bold tabular-nums transition-colors sm:row-span-2",
          isDone ? "cursor-default bg-(--app-success-soft) text-(--app-success)" : "cursor-pointer bg-(--app-accent) text-(--app-on-accent)",
        )}
      >
        {isDone ? <><Check aria-hidden="true" className="size-4" />{done}</> : "Check out"}
      </button>
      {/* On a phone it goes under the button, with the whole width to itself. */}
      {children && <div className="col-span-full mt-1 sm:col-span-1 sm:col-start-2">{children}</div>}
    </li>
  );
}
