"use client";

import {
  Activity, useEffect, useEffectEvent, useState, type CSSProperties, type KeyboardEvent, type MouseEvent, type ReactNode,
} from "react";
import Link from "next/link";
import { flushSync } from "react-dom";
import { ArrowRight, Expand, X } from "lucide-react";
import { jumpTo } from "@/components/motion/smooth-scroll";
import { usePlayOnTouch } from "@/components/motion/play-on-touch";
import { cn } from "@/lib/utils";

/** Leaves the site's header and a little air above an open card. */
const topGap = 80;

let latest: ViewTransition | undefined;

/**
 * Makes a change while the browser morphs each card into what it becomes (see globals.css).
 * Where that isn't supported, or for someone who prefers less motion, the change is immediate.
 */
function morph(kind: "open" | "switch" | "close", change: () => void) {
  if (!document.startViewTransition || matchMedia("(prefers-reduced-motion: reduce)").matches) {
    change();
    return;
  }
  const page = document.documentElement;
  page.dataset.morph = kind;
  const transition = document.startViewTransition(change);
  latest = transition;
  // A tab in the background skips the animation and still makes the change.
  transition.ready.catch(() => {});
  transition.finished.catch(() => {}).finally(() => {
    if (latest === transition) delete page.dataset.morph;
  });
}

export type ExpandingItem = {
  id: string;
  /** On the tab, once a card is open. */
  tab: string;
  icon: ReactNode;
  title: string;
  /** The card and what it opens into share these colors, so one can grow into the other. */
  tone: string;
  panel: ReactNode;
};

/** What a card needs to be able to open. */
export type ExpandingCard = {
  /** The whole card's, to come back to. */
  id: string;
  /** For the part that grows, with the class `morph-piece`. */
  piece: { "data-front"?: true; style: CSSProperties };
  /** For its link or button. */
  trigger: { "data-opens": ""; onClick: (event: MouseEvent) => void };
};

/**
 * Cards that grow into the whole section when they're chosen, with the others as tabs above them.
 * `children` lays out the cards. `group` tells one set from another and starts each card's id.
 */
export default function ExpandingCards({ group, label, items, openFromHash = false, className, children }: {
  group: string;
  label: string;
  items: ExpandingItem[];
  /** Also open the card that the address ends with, for links from other pages. */
  openFromHash?: boolean;
  className?: string;
  children: (card: (id: string) => ExpandingCard) => ReactNode;
}) {
  // `front` is the card that was opened or closed last. It passes over the others as it moves.
  const [{ open, front }, setView] = useState<{ open: string | null; front: string | null }>({ open: null, front: null });
  const stageId = `${group}-stage`;
  const cardId = (id: string) => `${group}-${id}`;
  const panelId = (id: string) => `${group}-${id}-open`;
  usePlayOnTouch(stageId);

  function show(id: string | null) {
    if (id === open) return;
    morph(!open ? "open" : id ? "switch" : "close", () => {
      flushSync(() => setView({ open: id, front: id ?? open }));
      if (id) {
        const stage = document.getElementById(stageId);
        if (stage) jumpTo(window.scrollY + stage.getBoundingClientRect().top - topGap);
        // On a phone the tabs are a row that scrolls sideways. Bring the open one to the middle.
        const tab = stage?.querySelector<HTMLElement>("[data-tabs] [aria-pressed=true]");
        const tabs = tab?.parentElement;
        if (tab && tabs) tabs.scrollTo({ left: tab.offsetLeft - (tabs.clientWidth - tab.offsetWidth) / 2, behavior: "instant" });
        document.getElementById(panelId(id))?.focus({ preventScroll: true });
      } else if (open) {
        // Back to the card it came from, in the middle of the screen.
        const card = document.getElementById(cardId(open));
        if (!card) return;
        const { top, height } = card.getBoundingClientRect();
        jumpTo(window.scrollY + top - (window.innerHeight - height) / 2);
        card.querySelector<HTMLElement>("[data-opens]")?.focus({ preventScroll: true });
      }
    });
  }

  const showFromHash = useEffectEvent(() => {
    const linked = items.find(({ id }) => location.hash === `#${cardId(id)}`);
    if (linked) show(linked.id);
  });
  useEffect(() => {
    if (!openFromHash) return;
    // The page arrives at the card first, so people see where the open one came from.
    const arrival = setTimeout(showFromHash, 500);
    return () => clearTimeout(arrival);
  }, [openFromHash]);

  function closeOnEscape(event: KeyboardEvent) {
    if (event.key === "Escape" && open) show(null);
  }

  const card = (id: string): ExpandingCard => ({
    id: cardId(id),
    piece: { "data-front": id === front || undefined, style: { viewTransitionName: cardId(id) } },
    trigger: {
      "data-opens": "",
      onClick: (event) => {
        // A link still opens in a new tab the usual ways.
        if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
        event.preventDefault();
        show(id);
      },
    },
  });

  return (
    <div id={stageId} onKeyDown={closeOnEscape} className={className}>
      <div hidden={open !== null}>{children(card)}</div>

      <div hidden={open === null}>
        <div className="sticky top-20 z-10 mb-4 flex items-center gap-2 rounded-full border border-border bg-background/85 p-1.5 shadow-lg shadow-black/5 backdrop-blur-xl">
          <div data-tabs role="group" aria-label={label} className="relative flex min-w-0 flex-1 gap-1 overflow-x-auto rounded-full [scrollbar-width:none]">
            {items.map(({ id, tab, icon }) => (
              <button
                key={id}
                type="button"
                aria-pressed={id === open}
                onClick={() => show(id)}
                style={id === open ? undefined : ({ "--morph-name": cardId(id) } as CSSProperties)}
                className={cn(
                  "morph-piece morph-tab flex min-h-11 flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-full px-2.5 text-sm font-semibold whitespace-nowrap transition-colors",
                  // A long row fits a small desktop screen without its icons.
                  items.length > 8 && "lg:max-xl:[&_svg]:hidden",
                  id === open ? "bg-foreground text-background" : "bg-muted hover:bg-accent hover:text-accent-foreground",
                )}
              >
                {icon}
                {tab}
              </button>
            ))}
          </div>
          <button
            type="button"
            aria-label="Close"
            onClick={() => show(null)}
            className="grid size-11 shrink-0 cursor-pointer place-items-center rounded-full transition-colors hover:bg-muted"
          >
            <X aria-hidden="true" className="size-5" />
          </button>
        </div>

        {/* Ready before they're opened, and as people left them when they come back. */}
        {items.map(({ id, title, tone, panel }) => (
          <Activity key={id} mode={id === open ? "visible" : "hidden"}>
            <div
              id={panelId(id)}
              role="region"
              aria-label={title}
              tabIndex={-1}
              data-snow="card"
              {...card(id).piece}
              // Clipping, unlike hiding, lets part of a panel stick while the rest scrolls.
              className={cn("morph-piece overflow-clip rounded-3xl border border-border px-5 py-8 outline-none sm:px-8 lg:p-10", tone)}
            >
              {panel}
            </div>
          </Activity>
        ))}
      </div>
    </div>
  );
}

/**
 * A card with a small picture that plays while the card is `live:` (see globals.css): under the
 * pointer, focused, in the middle of a phone's screen, or told to be. The whole card is its link or button.
 */
export function SceneCard({ card, title, text, tone, href, small, isLive, hasSnow = true, className, children }: {
  card?: ExpandingCard;
  title: string;
  text: string;
  tone: string;
  /** Its own page, if it has one. With `card` it opens here instead, and the link is for new tabs and search engines. */
  href?: string;
  /** On a phone, shows only the picture and a small title. Set the height with `className`. */
  small?: "phone";
  /** Plays the picture without waiting for a pointer. */
  isLive?: boolean;
  /** Off when what's around it gathers the snow instead (see christmas-snow.ts). */
  hasSnow?: boolean;
  className?: string;
  children: ReactNode;
}) {
  const action = "cursor-pointer text-left outline-none after:absolute after:inset-0 after:z-10";
  return (
    <article
      id={card?.id}
      data-snow={hasSnow ? "card" : undefined}
      data-small={small}
      data-live={isLive || undefined}
      {...card?.piece}
      className={cn(
        "live-card morph-piece relative flex h-100 scroll-mt-24 flex-col overflow-hidden rounded-3xl border border-border",
        className, tone,
      )}
    >
      <div aria-hidden="true" inert className="@container pointer-events-none relative min-h-0 flex-1 overflow-hidden select-none">
        {children}
      </div>
      <div className={cn("flex items-end justify-between gap-4 border-t border-current/10 px-6 pt-4.5 pb-5.5 sm:px-8 small:min-h-13.5 small:items-center small:px-3.5 small:py-2", tone)}>
        <div>
          <h3 className="text-lg leading-snug font-extrabold tracking-tight sm:text-xl small:text-[0.8125rem] small:leading-tight small:text-balance">
            {href
              ? <Link href={href} {...card?.trigger} className={action}>{title}</Link>
              : <button type="button" {...card?.trigger} className={action}>{title}</button>}
          </h3>
          <p className="mt-1 leading-6 opacity-75 small:hidden">{text}</p>
        </div>
        <span aria-hidden="true" className="grid size-11 shrink-0 place-items-center rounded-full border border-current/20 transition duration-300 live:scale-115 live:border-transparent live:bg-primary live:text-primary-foreground live:ease-pop small:hidden">
          {card ? <Expand className="size-4.5" /> : <ArrowRight className="size-5" />}
        </span>
      </div>
    </article>
  );
}
