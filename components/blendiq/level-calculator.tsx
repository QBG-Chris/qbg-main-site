"use client";

import { useState, type ReactNode } from "react";
import { Minus, Plus } from "lucide-react";
import { cn } from "@/lib/utils";
import { hairLevels, mixLevels } from "./hair-levels";

const withArticle = (level: number) => `${level === 8 ? "an" : "a"}\u00a0${level}`;
const colorOf = (level: number) => hairLevels[level - 1].color;

export default function LevelCalculator() {
  const [{ low, desired, high }, setLevels] = useState({ low: 5, desired: 6, high: 8 });
  const [batch, setBatch] = useState(60);
  const mix = mixLevels(low, desired, high, batch);
  const roles = new Map([[low, "Low"], [desired, "Desired"], [high, "High"]]);

  // Choosing a level moves the nearest end, or the desired level when it's between them.
  function choose(level: number) {
    setLevels((levels) => {
      if (level <= levels.low) return { ...levels, low: level };
      if (level >= levels.high) return { ...levels, high: level };
      return { ...levels, desired: level };
    });
  }

  return (
    <>
      <div data-reveal className="flex flex-wrap items-end justify-between gap-x-16 gap-y-5">
        <h2 id="level-calculator-title" className="blendiq-heading">
          <span className="block">You have {withArticle(low)} and {withArticle(high)}.</span>
          <span className="block">You need {withArticle(desired)}.</span>
        </h2>
        <p className="max-w-md text-lg leading-8 text-pretty text-muted-foreground">
          The level calculator works out how much of each to mix. This is the same math the app uses, and it’s free to keep.
        </p>
      </div>

      <div data-reveal className="mt-10 [--reveal-delay:100ms] lg:mt-12">
        {/* A shortcut for pointers. The labeled buttons below do the same for everyone. */}
        <div aria-hidden="true" className="flex h-64 items-end">
          {hairLevels.map(({ level, color, text }) => {
            const role = roles.get(level);
            return (
              <button
                key={level}
                type="button"
                tabIndex={-1}
                onClick={() => choose(level)}
                className={cn(
                  "blendiq-strands flex min-w-0 flex-1 cursor-pointer flex-col items-center justify-between rounded-t-lg py-3.5 transition-[height] duration-300 ease-out",
                  role === "Desired" ? "h-64" : role ? "h-52" : "h-32 hover:h-36",
                )}
                style={{ backgroundColor: color, color: text }}
              >
                <span className="font-bold max-md:[writing-mode:vertical-rl]">{role}</span>
                <span className="text-lg leading-tight font-extrabold">{level}</span>
              </button>
            );
          })}
        </div>

        <div className="grid items-center gap-x-14 gap-y-8 rounded-b-3xl border border-t-0 border-border bg-card p-5 text-card-foreground sm:p-8 xl:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)] xl:p-10">
          <div className="grid gap-x-10 gap-y-4 sm:grid-cols-2 xl:gap-y-6">
            <Stepper label="Low level" value={low} min={1} max={desired - 1} onChange={(value) => setLevels({ low: value, desired, high })} />
            <Stepper label="Desired level" value={desired} min={low + 1} max={high - 1} onChange={(value) => setLevels({ low, desired: value, high })} />
            <Stepper label="High level" value={high} min={desired + 1} max={10} onChange={(value) => setLevels({ low, desired, high: value })} />
            <Stepper label="Batch weight" unit=" g" step={10} value={batch} min={10} max={200} onChange={setBatch} />
          </div>

          <div role="status">
            <div aria-hidden="true" className="flex h-10 overflow-hidden rounded-xl ring-1 ring-border">
              <div className="transition-[width] duration-300 ease-out" style={{ width: `${mix.lowPercent}%`, backgroundColor: colorOf(low) }} />
              <div className="flex-1" style={{ backgroundColor: colorOf(high) }} />
            </div>
            <div className="mt-4 flex justify-between gap-4">
              <Amount grams={mix.lowGrams} level={low} percent={mix.lowPercent} />
              <Amount grams={mix.highGrams} level={high} percent={mix.highPercent} className="text-right" />
            </div>
          </div>
        </div>
      </div>
    </>
  );
}

function Amount({ grams, level, percent, className }: { grams: number; level: number; percent: number; className?: string }) {
  return (
    <p className={className}>
      <span className="block text-3xl font-extrabold tracking-tight tabular-nums">{grams} g</span>
      <span className="text-muted-foreground"> of level {level} ({percent}%)</span>
    </p>
  );
}

type StepperProps = {
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  unit?: string;
  onChange: (value: number) => void;
};

function Stepper({ label, value, min, max, step = 1, unit = "", onChange }: StepperProps) {
  const buttonClass =
    "grid size-11 cursor-pointer place-items-center rounded-full border border-border bg-background transition-colors hover:bg-muted aria-disabled:cursor-default aria-disabled:opacity-40 aria-disabled:hover:bg-background";
  // Stays focusable at its limit, so keyboard users keep their place.
  const button = (next: number, name: string, icon: ReactNode) => {
    const disabled = next < min || next > max;
    return (
      <button type="button" aria-label={`${name} ${label.toLowerCase()}`} aria-disabled={disabled} onClick={() => !disabled && onChange(next)} className={buttonClass}>
        {icon}
      </button>
    );
  };

  return (
    <div role="group" aria-label={label} className="flex items-center justify-between gap-3">
      <span className="font-semibold">{label}</span>
      <div className="flex items-center">
        {button(value - step, "Lower", <Minus aria-hidden="true" className="size-4.5" />)}
        <span className="min-w-19 text-center text-xl font-extrabold tabular-nums">{value}{unit}</span>
        {button(value + step, "Raise", <Plus aria-hidden="true" className="size-4.5" />)}
      </div>
    </div>
  );
}
