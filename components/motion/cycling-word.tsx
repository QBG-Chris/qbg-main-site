"use client";

import { useEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils";

const secondsPerWord = 2.6;

/** A word whose letters come or go one after another. Spaces between two words keep their width. */
function Letters({ word, leaving = false }: { word: string; leaving?: boolean }) {
  return (
    <span className="col-start-1 row-start-1">
      {[...word].map((letter, index) => (
        <span
          key={index}
          className={cn("inline-block whitespace-pre", leaving ? "animate-letter-out" : "animate-letter-in")}
          style={{ animationDelay: `${leaving ? index * 14 : 120 + index * 30}ms` }}
        >
          {letter}
        </span>
      ))}
    </span>
  );
}

/**
 * The end of a sentence, which changes every few seconds. It has a line to itself, so a longer word
 * never moves what's around it. Screen readers, and people who ask for less motion, get the first word.
 */
export default function CyclingWord({ words, className }: { words: readonly string[]; className?: string }) {
  const line = useRef<HTMLSpanElement>(null);
  const [turn, setTurn] = useState(0);
  const [word, previous] = [words[turn % words.length], turn > 0 && words[(turn - 1) % words.length]];

  useEffect(() => {
    const element = line.current;
    if (!element) return;
    const reduced = matchMedia("(prefers-reduced-motion: reduce)");
    let timer: number | undefined;

    function next() {
      // It waits under someone's pointer, for anyone who'd rather it held still.
      if (!element || document.hidden || reduced.matches || element.matches(":hover")) return;
      setTurn((count) => count + 1);
    }

    // Only while it's on screen.
    const observer = new IntersectionObserver((entries) => {
      window.clearInterval(timer);
      if (entries.at(-1)?.isIntersecting) timer = window.setInterval(next, secondsPerWord * 1000);
    });
    observer.observe(element);
    return () => {
      observer.disconnect();
      window.clearInterval(timer);
    };
  }, []);

  return (
    <>
      <span className="sr-only">{words[0]}</span>
      <span ref={line} aria-hidden className={cn("grid w-fit whitespace-nowrap", className)}>
        {previous && <Letters key={turn - 1} word={previous} leaving />}
        {/* The first word is simply there, and fades in with the rest of its section. */}
        {turn === 0 ? <span className="col-start-1 row-start-1">{word}</span> : <Letters key={turn} word={word} />}
      </span>
    </>
  );
}
