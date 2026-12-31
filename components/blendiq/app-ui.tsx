import type { ComponentProps, ReactNode } from "react";
import {
  ArrowLeft, CalendarPlus, Camera, ChevronRight, ChevronUp, EllipsisVertical, Mail, MessageSquareText, Phone, Plus, type LucideIcon,
} from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * Pieces shared by the previews of the BlendIQ app. Colors come from `.blendiq-app` in globals.css, and
 * the corners from the app's qbg_tokens.dart: 20 for a card, 14 for a button and 10 for what's in a card.
 */
export const appCardClass = "rounded-[20px] border border-(--app-border) bg-(--app-card)";
/** One of the app's cards by itself, as a panel in a demo. */
export const appPanelClass = "blendiq-app rounded-[20px] border border-(--app-border) bg-(--app-card)! text-sm leading-[1.4]";
export const appRowClass = "rounded-[10px] border border-(--app-border)";
export const appButtonClass =
  "flex min-h-11 items-center justify-center gap-2 rounded-[14px] bg-(--app-accent) px-4 font-bold text-(--app-on-accent)";
export const appOutlineButtonClass =
  "flex min-h-11 items-center justify-center gap-2 rounded-[14px] border border-(--app-muted)/35 bg-(--app-card) px-4 font-bold";
export const appPillClass = "inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs leading-[1.3] font-semibold whitespace-nowrap";
/** Over a button or a pill, for what's checked out, saved or approved. */
export const appDoneClass = "bg-(--status-success-soft) text-(--status-success-ink)";
export const appWarningClass = "bg-(--status-warning-soft) text-(--status-warning-ink)";

/** A choice between views. The chosen one is dark on light, or light on dark. */
export const appSegmentsClass = "rounded-full border border-(--app-border) bg-(--app-card) p-1 font-semibold";
export const appSegmentClass = (isChosen: boolean) =>
  cn("rounded-full transition-colors", isChosen ? "bg-(--app-foreground) text-(--app-background)" : "text-(--app-muted)");

/** Something on a timeline, with a strip of its color down the side. Place it with `absolute`. */
export const appVisitClass = "overflow-hidden rounded-[10px] border before:absolute before:inset-y-0 before:left-0 before:w-1";
export const appVisitTones = {
  booked: "border-(--app-accent)/25 bg-(--app-selected) before:bg-(--app-accent)",
  done: "border-(--app-success)/25 bg-(--app-success-soft) before:bg-(--app-success)",
  busy: "border-(--app-border) bg-(--app-idle) before:bg-(--app-muted)/40",
};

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

export function AppIconTile({ icon: Icon, className }: { icon: LucideIcon; className?: string }) {
  return (
    <span aria-hidden="true" className={cn("grid size-9 shrink-0 place-items-center rounded-[10px] bg-(--app-accent)/12 text-(--app-accent)", className)}>
      <Icon className="size-4.5" />
    </span>
  );
}

/** The top of a section in the Client Vault. `isPicture` adds its buttons, where nobody can press them. */
export function AppSectionTitle({ icon, count, isPicture, as: Title = "p", children }: {
  icon: LucideIcon;
  count?: number;
  isPicture?: boolean;
  as?: "p" | "h5";
  children: ReactNode;
}) {
  return (
    <div className="flex min-h-11 shrink-0 items-center gap-3">
      <AppIconTile icon={icon} />
      <Title className="text-base font-bold tracking-[-0.0125em] whitespace-nowrap">{children}</Title>
      {count !== undefined && <span className="-ml-1 text-(--app-muted)">{count}</span>}
      {isPicture && (
        <span aria-hidden="true" className="ml-auto flex items-center gap-3.5 pr-1.5">
          <Plus className="size-5 text-(--app-accent)" />
          <ChevronUp className="size-5 text-(--app-muted)" />
        </span>
      )}
    </div>
  );
}

const contactActions: [LucideIcon, string][] = [[Phone, "Call"], [MessageSquareText, "Text"], [Mail, "Email"], [CalendarPlus, "Book"]];

/** The client at the top of their page on a phone. It's a picture, so its buttons can't be pressed. */
export function AppClientCard({ initials, name, phone, email }: { initials: string; name: string; phone: string; email: string }) {
  return (
    <div className="rounded-[20px] border border-white/16 bg-(--app-client) bg-[radial-gradient(110%_110%_at_100%_100%,var(--app-client-glow),transparent)] p-4 pt-2 text-[#fffafc]">
      <p className="flex h-11 items-center gap-4 pl-2 text-xl font-extrabold tracking-[-0.5px]">
        <ArrowLeft aria-hidden="true" className="size-5" />
        {name}
        <EllipsisVertical aria-hidden="true" className="ml-auto size-5" />
      </p>
      <div className="mt-3 flex items-center gap-3.5">
        <span aria-hidden="true" className="relative rounded-full border border-(--app-client-accent)/25 p-0.75">
          <AppAvatar className="size-16 bg-(--app-client-accent) text-[22px] text-black">{initials}</AppAvatar>
          <span className="absolute right-0 bottom-0 grid size-7 place-items-center rounded-full border-3 border-(--app-client) bg-(--app-client-accent) text-black">
            <Camera className="size-3.5" />
          </span>
        </span>
        <div className="space-y-1.5 text-[13px] whitespace-nowrap [&_svg]:size-3.5 [&_svg]:shrink-0 [&_svg]:text-(--app-client-muted)">
          <p className="flex items-center gap-1.5"><Phone aria-hidden="true" />{phone}<ChevronRight aria-hidden="true" /></p>
          <p className="flex items-center gap-1.5"><Mail aria-hidden="true" />{email}<ChevronRight aria-hidden="true" /></p>
        </div>
      </div>
      <div aria-hidden="true" className="mt-3 grid grid-cols-4 gap-2">
        {contactActions.map(([Icon, label]) => (
          <span key={label} className="flex h-14 flex-col items-center justify-center gap-1 rounded-[14px] border border-white/34 bg-white/9 leading-[1.25] font-bold">
            <Icon className="size-4.5 text-(--app-client-accent)" />
            {label}
          </span>
        ))}
      </div>
    </div>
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
