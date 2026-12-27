import type { ComponentProps, ReactNode } from "react";
import { cn } from "@/lib/utils";

/** Pieces shared by the previews of the BlendIQ app. Colors come from `.blendiq-app` in globals.css. */
export const appCardClass = "rounded-[10px] border border-(--app-border) bg-(--app-card)";
export const appButtonClass =
  "flex min-h-11.5 items-center justify-center gap-2 rounded-[10px] bg-(--app-accent) px-4 font-bold text-(--app-on-accent)";

export function AppAvatar({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        "grid size-10 shrink-0 place-items-center rounded-full bg-(--app-accent) text-[13px] font-bold text-(--app-on-accent)",
        className,
      )}
    >
      {children}
    </span>
  );
}

export function PhoneFrame({ children, className, ...props }: ComponentProps<"div"> & { "data-app-theme"?: "dark" }) {
  return (
    <div
      className={cn(
        "blendiq-app max-w-full overflow-hidden rounded-[3rem] border-[10px] border-black text-sm leading-[1.4] ring-1 ring-white/20",
        className,
      )}
      {...props}
    >
      {children}
    </div>
  );
}
