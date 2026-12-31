"use client";

import { useEffect, useRef, useState } from "react";
import { demoCards } from "@/components/blendiq/demo-cards";
import { SceneCard } from "@/components/motion/expanding-cards";
import { cn } from "@/lib/utils";

/** The longest picture plays for a little over three seconds. The rest is time to look at how it ends. */
const secondsPerDemo = 5;
/** A new card has mostly faded in before its picture starts. */
const secondsToFadeIn = 0.35;

/**
 * One card that shows every demo from /blend-iq in turn, playing each one's picture as it comes up.
 * It links to the demo it's showing. People who ask for less motion get the first one.
 */
export default function CyclingDemo() {
  const stage = useRef<HTMLDivElement>(null);
  const [turn, setTurn] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const shown = turn % demoCards.length;
  const previous = turn > 0 ? (turn - 1) % demoCards.length : null;

  useEffect(() => {
    const element = stage.current;
    if (!element) return;
    const reduced = matchMedia("(prefers-reduced-motion: reduce)");
    const canHover = matchMedia("(hover: hover)");
    let timer: number | undefined;

    function play() {
      setIsPlaying(true);
      timer = window.setTimeout(next, secondsPerDemo * 1000);
    }

    function next() {
      // Nothing changes under someone's pointer, finger or focus.
      const isHeld = element?.matches(canHover.matches ? ":hover, :focus-within" : ":active, :focus-within");
      if (isHeld || document.hidden || reduced.matches) {
        timer = window.setTimeout(next, 1000);
        return;
      }
      setTurn((count) => count + 1);
      setIsPlaying(false);
      timer = window.setTimeout(play, secondsToFadeIn * 1000);
    }

    // Only while it's around the middle of the screen.
    const observer = new IntersectionObserver((entries) => {
      window.clearTimeout(timer);
      if (entries.at(-1)?.isIntersecting) play();
    }, { rootMargin: "-25% 0px" });
    observer.observe(element);
    return () => {
      observer.disconnect();
      window.clearTimeout(timer);
    };
  }, []);

  return (
    <div ref={stage} data-snow="card" className="relative h-100 rounded-3xl">
      {demoCards.map(({ id, title, text, tone, Scene }, index) => {
        const isShown = index === shown;
        return (
          <div
            key={id}
            inert={!isShown}
            // The new one fades in over the old one, which goes once it's covered.
            className={cn("absolute inset-0 transition-opacity", isShown ? "z-1 duration-600" : "opacity-0 delay-600 duration-0")}
          >
            <SceneCard
              href={`/blend-iq#demo-${id}`}
              title={title}
              text={text}
              tone={tone}
              hasSnow={false}
              // The old one stays as it ended until it's out of sight.
              isLive={isShown ? isPlaying : index === previous}
              className="h-full"
            >
              <Scene />
            </SceneCard>
          </div>
        );
      })}
    </div>
  );
}
