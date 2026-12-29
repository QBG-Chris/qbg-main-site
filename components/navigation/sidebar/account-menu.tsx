"use client";

import { useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Banknote, CalendarDays, ChartColumn, ChevronDown, CircleUserRound, ContactRound, CreditCard, LayoutDashboard, MapPin,
  MessageSquareText, Package, PanelLeft, Scissors, Settings, Sparkles, Store, UserRoundPlus, UsersRound, X,
  type LucideIcon,
} from "lucide-react";
import { Dialog } from "radix-ui";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import type { AccountMenuGroup, AccountMenuLink } from "@/lib/account-menu";
import { cn } from "@/lib/utils";

const icons: Record<AccountMenuLink["icon"], LucideIcon> = {
  account: CircleUserRound,
  plan: Sparkles,
  overview: LayoutDashboard,
  locations: MapPin,
  team: UsersRound,
  onboarding: UserRoundPlus,
  calendar: CalendarDays,
  clients: ContactRound,
  services: Scissors,
  messaging: MessageSquareText,
  inventory: Package,
  finances: ChartColumn,
  billing: CreditCard,
  settings: Settings,
  portal: Store,
  rent: Banknote,
};

/** The page itself, or the closest one above it. A renter's page belongs to Locations. */
function findCurrent(groups: AccountMenuGroup[], pathname: string) {
  return groups
    .flatMap(({ links }) => links)
    .filter(({ href }) => pathname === href || pathname.startsWith(`${href}/`))
    .sort((a, b) => b.href.length - a.href.length)[0];
}

/**
 * Next.js doesn't scroll up for a new page whose top is still on screen, even when the site
 * header or the menu bar covers its heading. This does, but only for a page that a link opened,
 * so back and forward keep the position they restore.
 */
function useStartAtTop(pathname: string) {
  const followed = useRef<string | null>(null);

  useEffect(() => {
    function onClick(event: MouseEvent) {
      const link = event.target instanceof Element && event.target.closest("a");
      // Next.js prevents the default only when it opens the link in this tab itself.
      if (link && event.defaultPrevented) followed.current = link.pathname;
    }
    window.addEventListener("click", onClick);
    return () => window.removeEventListener("click", onClick);
  }, []);

  useLayoutEffect(() => {
    if (followed.current === pathname) window.scrollTo({ top: 0, behavior: "instant" });
    followed.current = null;
  }, [pathname]);
}

function MenuLink({ link, active, onNavigate }: { link: AccountMenuLink; active: boolean; onNavigate?: () => void }) {
  const pathname = usePathname();
  const Icon = icons[link.icon];
  return (
    <Link
      href={link.href}
      onClick={onNavigate}
      aria-current={active ? (pathname === link.href ? "page" : "true") : undefined}
      className={cn(
        "flex min-h-11 items-center gap-3 rounded-lg px-3 text-sm font-medium transition-colors focus-visible:-outline-offset-2 lg:min-h-9",
        active
          ? "bg-primary/10 font-semibold text-foreground"
          : "text-muted-foreground hover:bg-muted hover:text-foreground",
      )}
    >
      <Icon className={cn("size-4.5 shrink-0", active && "text-primary")} aria-hidden="true" />
      <span className="truncate" title={link.label}>{link.label}</span>
      {!!link.waiting && (
        <span className="ml-auto grid h-5 min-w-5 shrink-0 place-items-center rounded-full bg-primary px-1.5 text-xs font-bold text-primary-foreground tabular-nums">
          {link.waiting}
          <span className="sr-only">{link.waiting === 1 ? "invitation" : "invitations"} waiting</span>
        </span>
      )}
    </Link>
  );
}

function MenuLinks({ groups, onNavigate }: { groups: AccountMenuGroup[]; onNavigate?: () => void }) {
  const current = findCurrent(groups, usePathname());
  const id = useId();
  // Someone in several businesses sees one unfolded: the one they're in, or else their first.
  const workspaces = groups.filter(({ isWorkspace }) => isWorkspace);
  const unfolded = workspaces.find(({ links }) => links.some((link) => link === current)) ?? workspaces[0];
  const [chosen, setChosen] = useState<Record<string, boolean>>({});
  return (
    <div className="space-y-4">
      {groups.map((group) => {
        const { id: key, label, links } = group;
        const folds = Boolean(group.isWorkspace) && workspaces.length > 1;
        const open = !folds || (chosen[key] ?? group === unfolded);
        const labelId = `${id}-${key}`;
        return (
          <div key={key}>
            {label && (folds ? (
              <button
                type="button" id={labelId} aria-expanded={open} aria-controls={`${labelId}-links`}
                onClick={() => setChosen({ ...chosen, [key]: !open })}
                className="flex min-h-11 w-full items-center justify-between gap-2 rounded-lg px-3 text-left text-xs font-semibold text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:-outline-offset-2 lg:min-h-9"
              >
                <span className="truncate" title={label}>{label}</span>
                <ChevronDown className={cn("size-4 shrink-0 transition-transform", !open && "-rotate-90")} aria-hidden="true" />
              </button>
            ) : <p id={labelId} className="truncate px-3 text-xs font-semibold text-muted-foreground" title={label}>{label}</p>)}
            <ul
              id={`${labelId}-links`} hidden={!open} className={cn("space-y-0.5", label && "mt-1.5")}
              {...(label ? { "aria-labelledby": labelId } : { "aria-label": "Your account" })}
            >
              {links.map((link) => (
                <li key={link.href} className={cn(link.divided && "mt-2 border-t border-border pt-2")}>
                  <MenuLink link={link} active={link === current} onNavigate={onNavigate} />
                </li>
              ))}
            </ul>
          </div>
        );
      })}
    </div>
  );
}

/** On a short screen the menu scrolls by itself, so bring the current page's link into its view. */
function useCurrentInView(pathname: string) {
  const menu = useRef<HTMLElement>(null);
  useEffect(() => {
    const nav = menu.current;
    const link = nav?.querySelector<HTMLElement>("a[aria-current]");
    if (!nav || !link) return;
    const [frame, box] = [nav.getBoundingClientRect(), link.getBoundingClientRect()];
    if (box.top < frame.top || box.bottom > frame.bottom) nav.scrollTop += box.top - frame.top - frame.height / 2;
  }, [pathname]);
  return menu;
}

const strip = "-mx-5 mb-4 px-5 py-3 sm:-mx-8 sm:px-8 lg:hidden";
const bar = "h-12 w-full rounded-xl";

/** A side menu that stays in view on wide screens. On smaller ones, a bar names the page and opens it. */
export function AccountMenu({ groups }: { groups: AccountMenuGroup[] }) {
  const pathname = usePathname();
  const [openPath, setOpenPath] = useState<string | null>(null);
  const close = () => setOpenPath(null);
  const menu = useCurrentInView(pathname);
  useStartAtTop(pathname);

  return (
    <>
      <Dialog.Root open={pathname === openPath} onOpenChange={(open) => setOpenPath(open ? pathname : null)}>
        <div className={cn(strip, "sticky top-18 z-30 bg-background/90 backdrop-blur-xl")}>
          <Dialog.Trigger asChild>
            {/* It is already in view, so getting focus back must not scroll the page to clear it. */}
            <Button variant="outline" className={cn(bar, "scroll-mt-0 gap-3 bg-card px-4 text-base shadow-sm dark:bg-card dark:hover:bg-muted")}>
              <PanelLeft className="size-5 text-primary" aria-hidden="true" />
              <span className="sr-only">Browse your account, now on </span>
              <span className="truncate">{findCurrent(groups, pathname)?.label ?? "Account"}</span>
              <ChevronDown className="ml-auto text-muted-foreground" aria-hidden="true" />
            </Button>
          </Dialog.Trigger>
        </div>
        <Dialog.Portal>
          <Dialog.Overlay className="fixed inset-0 z-60 bg-black/50 duration-200 data-open:animate-in data-open:fade-in-0 data-closed:animate-out data-closed:fade-out-0" />
          <Dialog.Content
            aria-describedby={undefined}
            className="fixed inset-y-0 left-0 z-60 w-[min(20rem,85vw)] overflow-y-auto overscroll-contain border-r border-border bg-background p-4 pb-[max(1rem,env(safe-area-inset-bottom))] shadow-xl outline-none duration-200 data-open:animate-in data-open:slide-in-from-left data-closed:animate-out data-closed:slide-out-to-left"
          >
            <div className="mb-4 flex items-center justify-between gap-3 pl-3">
              <Dialog.Title className="text-lg font-bold tracking-tight">Your account</Dialog.Title>
              <Dialog.Close asChild>
                <Button variant="ghost" size="icon" className="rounded-full" aria-label="Close menu"><X /></Button>
              </Dialog.Close>
            </div>
            <nav aria-label="Account"><MenuLinks groups={groups} onNavigate={close} /></nav>
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>

      <nav
        ref={menu}
        aria-label="Account"
        className="sticky top-30 hidden max-h-[calc(100dvh-9.5rem)] self-start overflow-y-auto overscroll-contain rounded-2xl border border-border bg-card p-3 lg:block"
      >
        <MenuLinks groups={groups} />
      </nav>
    </>
  );
}

/** Holds the menu's place, so the page beside it never moves. */
export function AccountMenuSkeleton() {
  return (
    <>
      <div className={strip}><Skeleton className={cn(bar, "block")} /></div>
      <div className="hidden self-start rounded-2xl border border-border bg-card p-3 lg:block">
        <div className="space-y-0.5">
          {["w-16", "w-24"].map((width) => (
            <p key={width} className="flex min-h-9 items-center px-3 text-sm"><Skeleton className={width} /></p>
          ))}
        </div>
        <p className="mt-4 px-3 text-xs"><Skeleton className="w-16" /></p>
        <div className="mt-1.5 space-y-0.5">
          {["w-20", "w-16", "w-22", "w-18", "w-24"].map((width) => (
            <p key={width} className="flex min-h-9 items-center px-3 text-sm"><Skeleton className={width} /></p>
          ))}
        </div>
      </div>
    </>
  );
}
