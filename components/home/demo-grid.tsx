"use client";

import { useEffect, useRef, useState } from "react";
import { demoCards, type DemoId } from "@/components/blendiq/demo-cards";
import { SceneCard } from "@/components/motion/expanding-cards";
import { usePlayOnTouch } from "@/components/motion/play-on-touch";
import { cn } from "@/lib/utils";

const secondsBetweenSwaps = 3;

/**
 * Four spots with three demos each. They swap one spot at a time, in the order of `turn`, so
 * neighbors never change together. Heights differ so the gaps in one column don't line up with
 * the other's, and both columns end together. `--scale` is the size of the picture.
 */
const spots: { demos: DemoId[]; turn: number; className: string }[] = [
  { demos: ["day", "finance", "maps"], turn: 0, className: "col-start-1 row-span-5" },
  { demos: ["backbar", "texts", "punches"], turn: 2, className: "col-start-2 row-span-4 max-sm:[--scale:0.4]" },
  { demos: ["booking", "levels", "vault"], turn: 3, className: "col-start-1 row-span-4" },
  { demos: ["team", "reminders", "formulas"], turn: 1, className: "col-start-2 row-span-5" },
];

function DemoCard({ id }: { id: DemoId }) {
  const { title, text, tone, Scene } = demoCards.find((card) => card.id === id)!;
  return (
    <SceneCard small="always" hasSnow={false} href={`/blend-iq#demo-${id}`} title={title} text={text} tone={tone} className="h-full rounded-2xl">
      {/* The scenes are drawn for a full-size card, so they get that much room and then shrink to fit. */}
      <div className="@container absolute top-0 left-0 size-[calc(100%/var(--scale))] origin-top-left scale-(--scale)">
        <Scene />
      </div>
    </SceneCard>
  );
}

/**
 * All the demo cards from /blend-iq, small, taking turns in four spots. Each one links to its demo there.
 * Taking turns only changes which cards are there. Their pictures play as they do on any other card.
 */
export default function DemoGrid() {
  const grid = useRef<HTMLDivElement>(null);
  const [swaps, setSwaps] = useState(0);
  usePlayOnTouch("blend-iq-demos");

  useEffect(() => {
    const element = grid.current;
    if (!element) return;
    const reduced = matchMedia("(prefers-reduced-motion: reduce)");
    const canHover = matchMedia("(hover: hover)");
    let timer: number | undefined;

    function swap() {
      if (!element || reduced.matches) return;
      // Nothing changes under someone's pointer, finger or focus, or while a picture is still playing.
      if (element.matches(canHover.matches ? ":hover, :focus-within" : ":active, :focus-within")) return;
      if (element.getAnimations({ subtree: true }).some((animation) => animation instanceof CSSTransition)) return;
      setSwaps((count) => count + 1);
    }

    // Only while it's around the middle of the screen.
    const observer = new IntersectionObserver((entries) => {
      window.clearInterval(timer);
      if (!entries.at(-1)?.isIntersecting) return;
      timer = window.setInterval(swap, secondsBetweenSwaps * 1000);
    }, { rootMargin: "-25% 0px" });
    observer.observe(element);
    return () => {
      observer.disconnect();
      window.clearInterval(timer);
    };
  }, []);

  return (
    <div
      ref={grid}
      id="blend-iq-demos"
      className="mx-auto grid [--scale:0.45] auto-rows-[2.1rem] grid-flow-dense grid-cols-2 gap-3 sm:max-w-xl sm:[--scale:0.5] sm:auto-rows-[2.5rem] lg:max-w-none"
    >
      {spots.map(({ demos, turn, className }) => {
        const shown = Math.floor((swaps + spots.length - 1 - turn) / spots.length) % demos.length;
        return (
          <div key={turn} data-reveal className={className} style={{ "--reveal-delay": `${turn * 90}ms` } as React.CSSProperties}>
            <div data-snow="card" className="relative h-full rounded-2xl">
              {demos.map((id, index) => {
                const isShown = index === shown;
                return (
                  <div
                    key={id}
                    inert={!isShown}
                    // The new one fades in over the old one, which goes once it's covered.
                    className={cn("absolute inset-0 transition-opacity", isShown ? "z-1 duration-600" : "opacity-0 delay-600 duration-0")}
                  >
                    <DemoCard id={id} />
                  </div>
                );
              })}
            </div>
          </div>
        );
      })}
    </div>
  );
}
