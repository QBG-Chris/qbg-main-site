"use client";

import { useState, type CSSProperties } from "react";
import { Check, Copy, RotateCcw } from "lucide-react";
import { cn } from "@/lib/utils";
import { appButtonClass } from "./app-ui";
import { formulaColor, formulaNamed, hairColors, recipeOf, shadeColor, tones, weigh, type Formula, type HairColor, type Tone } from "./formulas";
import HairSwatch, { ChartSwatch } from "./hair-swatch";

const [lightest, heaviest] = [20, 120];
const opening = { color: hairColors[0], level: 7, tone: "Warm" as Tone, name: "Ginger Snap" };
const openingBatch = 60;
const help = "Choose a color to fan out its formulas.";
/** The hair on each color's button. */
const examples: Record<string, string> = { Copper: "Ginger Snap", Brunette: "Iced Mocha", Violet: "Pretty n’ Plum", Bronde: "Milk Tea" };
/** The app's colors for the chosen tone. */
const toneClass: Record<Tone, string> = { Cool: "bg-[#b2e5ff]", Neutral: "bg-[#d2d0d3]", Warm: "bg-[#fdcdac]" };
const developerColor = "#f6e7dc";
const labelClass = "font-bold";

const levelsOf = ({ levels }: HairColor) => Object.keys(levels).map(Number);
const formulasFor = ({ color, level, tone }: { color: HairColor; level: number; tone: Tone }) => color.levels[level][tone] ?? [];

/** Pick a color, level and tone, choose one of the formulas that match, and weigh it out. */
export default function FormulaDemo() {
  const [look, setLook] = useState(opening);
  const [batch, setBatch] = useState(openingBatch);
  /** The recipes on Dana's profile. */
  const [saved, setSaved] = useState<string[]>([]);
  const [news, setNews] = useState(help);

  const { color, level, tone } = look;
  const formulas = formulasFor(look);
  const chosen = formulas.find(({ name }) => name === look.name) ?? formulas[0];
  const recipe = recipeOf(chosen, batch);
  const isSaved = saved.includes(recipe);

  /** Keeps the tone and formula when the new color or level has them too. */
  function change(changes: Partial<typeof opening>) {
    const next = { ...look, ...changes };
    if (!next.color.levels[next.level]) [next.level] = levelsOf(next.color);
    if (!formulasFor(next).length) next.tone = tones.findLast((other) => next.color.levels[next.level][other])!;
    const matches = formulasFor(next);
    if (!matches.some(({ name }) => name === next.name)) next.name = matches[0].name;
    setLook(next);
    setNews(`${matches.length} ${matches.length === 1 ? "formula" : "formulas"} for ${next.tone.toLowerCase()} ${next.color.name.toLowerCase()} at level ${next.level}.`);
  }

  async function copy() {
    try {
      await navigator.clipboard.writeText(recipe);
      setNews(`${chosen.name} is copied, weights and all.`);
    } catch {
      setNews("Your browser didn’t let us copy that.");
    }
  }

  function startOver() {
    setLook(opening);
    setBatch(openingBatch);
    setSaved([]);
    setNews(help);
  }

  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-x-12 gap-y-4">
        <h3 className="blendiq-demo-heading xl:max-w-md!">The formula for that look</h3>
        <p className="max-w-lg text-lg leading-8 text-pretty text-foreground/75">
          Choose a color, level and tone to see formulas that match, weighed out for the batch you’re mixing. These are some of the
          ones in the app. It’s on every plan, Free included.
        </p>
      </div>

      <div className="mt-8 grid grid-cols-1 gap-x-12 gap-y-7 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.45fr)] lg:grid-rows-[auto_1fr] xl:gap-x-16">
        <div className="space-y-7 lg:row-span-2 lg:space-y-10">
          <div role="group" aria-label="Color">
            <p aria-hidden="true" className={labelClass}>Color</p>
            <div className="mt-3 grid grid-cols-4 gap-2.5">
              {hairColors.map((other) => (
                <button
                  key={other.name}
                  type="button"
                  aria-pressed={other === color}
                  onClick={() => change({ color: other })}
                  className="group cursor-pointer rounded-2xl text-center text-[13px] font-semibold sm:text-sm"
                >
                  <HairSwatch
                    color={formulaColor(formulaNamed(examples[other.name]))}
                    className={cn("mb-2 h-18 rounded-2xl lg:h-36 ring-offset-3 ring-offset-(--stage) transition-shadow", other === color ? "ring-3 ring-foreground" : "ring-1 ring-black/10 group-hover:ring-3 group-hover:ring-foreground/25")}
                  />
                  {other.name}
                </button>
              ))}
            </div>
          </div>

          <div className="flex flex-wrap gap-x-5 gap-y-7 sm:gap-x-8">
            <div role="group" aria-label="Level">
              <p aria-hidden="true" className={labelClass}>Level</p>
              <div className="mt-3 flex gap-1.5 sm:gap-2">
                {levelsOf(color).map((other) => (
                  <button
                    key={other}
                    type="button"
                    aria-pressed={other === level}
                    onClick={() => change({ level: other })}
                    className={cn(
                      "size-11 cursor-pointer rounded-full border text-lg font-extrabold transition-colors",
                      other === level ? "border-foreground bg-foreground text-background" : "border-foreground/25 hover:bg-foreground/5",
                    )}
                  >
                    {other}
                  </button>
                ))}
              </div>
            </div>
            <div role="group" aria-label="Tone" className="min-w-44 flex-1">
              <p aria-hidden="true" className={labelClass}>Tone</p>
              <div className="relative mt-3 grid h-11 grid-cols-3 rounded-full bg-background/70 p-1">
                <span
                  aria-hidden="true"
                  className={cn("absolute inset-y-1 left-1 w-[calc((100%-0.5rem)/3)] rounded-full shadow-sm transition-[translate,background-color] duration-300 ease-pop", toneClass[tone])}
                  style={{ translate: `${tones.indexOf(tone) * 100}%` }}
                />
                {tones.map((other) => {
                  // Stays focusable, so keyboard users keep their place.
                  const isEmpty = !color.levels[level][other];
                  return (
                    <button
                      key={other}
                      type="button"
                      aria-pressed={other === tone}
                      aria-disabled={isEmpty}
                      onClick={() => !isEmpty && change({ tone: other })}
                      className={cn("relative cursor-pointer rounded-full text-sm font-semibold transition-colors aria-disabled:cursor-default aria-disabled:opacity-35", other === tone && "text-[#0a0a0a]")}
                    >
                      {other}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          <div>
            <p className="flex items-baseline justify-between gap-4 font-bold">
              <label htmlFor="formula-weight">Total color weight</label>
              <span aria-hidden="true" className="text-xl font-extrabold tabular-nums">{batch} g</span>
            </p>
            <input
              id="formula-weight"
              type="range"
              min={lightest}
              max={heaviest}
              step={10}
              value={batch}
              onChange={(event) => setBatch(event.currentTarget.valueAsNumber)}
              aria-valuetext={`${batch} grams`}
              className="mt-1 h-11 w-full cursor-pointer accent-foreground"
            />
          </div>
        </div>

        <SwatchFan
          formulas={formulas}
          chosen={chosen}
          onChoose={(name) => {
            setLook({ ...look, name });
            setNews(`${name}, weighed out for ${batch} g of color.`);
          }}
        />

        <div className="blendiq-app relative z-2 self-start rounded-2xl border border-(--app-border) bg-(--app-card)! p-4 text-sm leading-[1.4] shadow-xl shadow-black/10 sm:p-5">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h4 className="text-lg leading-snug font-bold">{chosen.name}</h4>
              <p className="text-[13px] text-(--app-muted)">{color.name} · Level {level} · {tone}</p>
            </div>
            <button
              type="button"
              aria-label="Copy formula"
              title="Copy formula"
              onClick={copy}
              className="grid size-11 shrink-0 cursor-pointer place-items-center rounded-[10px] border border-(--app-border) transition-colors hover:bg-(--app-idle)"
            >
              <Copy aria-hidden="true" className="size-4.5" />
            </button>
          </div>
          <div className="mt-3 grid items-center gap-x-8 gap-y-4 sm:grid-cols-[12.5rem_minmax(0,1fr)]">
            <BowlOnScale formula={chosen} batch={batch} />
            <div>
              {chosen.pretone && <p className="mb-2 rounded-[8px] bg-(--app-idle) px-3 py-2 text-[13px]"><b>First,</b> pretone with {chosen.pretone}.</p>}
              <ul className="divide-y divide-(--app-border)">
                {weigh(chosen, batch).map(({ shade, grams }) => <Weight key={shade} name={`SEQ ${shade}`} grams={grams} color={shadeColor(shade)} />)}
                <Weight name="Developer" grams={batch} color={developerColor} />
              </ul>
              <button
                type="button"
                aria-disabled={isSaved}
                onClick={() => {
                  if (isSaved) return;
                  setSaved([...saved, recipe]);
                  setNews(`${chosen.name} is on Dana’s profile now, so next time you won’t have to look it up.`);
                }}
                className={cn(appButtonClass, "mt-3 w-full transition-colors", isSaved ? "cursor-default bg-(--app-success-soft) text-(--app-success)" : "cursor-pointer")}
              >
                {isSaved ? <><Check aria-hidden="true" className="size-4" />Saved to Dana</> : "Save to Dana"}
              </button>
            </div>
          </div>
        </div>
      </div>

      <div className="mt-6 flex flex-wrap items-center justify-between gap-x-8 gap-y-3">
        <p role="status" className="text-foreground/75">{news}</p>
        <button
          type="button"
          onClick={startOver}
          className="flex min-h-11 cursor-pointer items-center gap-2 rounded-full border border-current/25 px-4.5 text-sm font-semibold transition-colors hover:bg-foreground/5"
        >
          <RotateCcw aria-hidden="true" className="size-4" />
          Start over
        </button>
      </div>
    </>
  );
}

/** The matching formulas, fanned out like a color chart. The chosen one stands out of the fan. */
function SwatchFan({ formulas, chosen, onChoose }: { formulas: readonly Formula[]; chosen: Formula; onChoose: (name: string) => void }) {
  const gaps = Math.max(formulas.length - 1, 1);
  return (
    // What they're held by is behind what comes under them.
    <div role="group" aria-label="Formulas" className={cn("relative -mb-14 h-60 [--most:72deg] sm:h-72 sm:[--most:84deg]", formulas.length > 4 ? "[--wide:4rem] sm:[--wide:5.5rem]" : "[--wide:5.5rem] sm:[--wide:7rem]")}>
      {formulas.map((formula, index) => {
        const isChosen = formula === chosen;
        return (
          <button
            // By place, so a swatch turns into the one that takes its place.
            key={index}
            type="button"
            aria-pressed={isChosen}
            onClick={() => onChoose(formula.name)}
            className={cn(
              "group absolute top-8 left-1/2 -ml-[calc(var(--wide)/2)] h-52 w-(--wide) origin-[50%_115%] cursor-pointer rounded-xl transition-[rotate,width,margin] duration-500 ease-pop sm:h-64",
              "motion-safe:animate-in motion-safe:duration-500 motion-safe:fade-in",
              isChosen && "z-1",
            )}
            style={{ rotate: `calc(min(20deg, var(--most) / ${gaps}) * ${index - (formulas.length - 1) / 2})` }}
          >
            <ChartSwatch name={formula.name} color={formulaColor(formula)} className={cn("h-full transition-[translate] duration-300 ease-pop", isChosen ? "-translate-y-6" : "group-hover:-translate-y-2")} />
          </button>
        );
      })}
    </div>
  );
}

/** Each shade in the bowl as it's weighed, with the developer on top. */
function BowlOnScale({ formula, batch }: { formula: Formula; batch: number }) {
  const layers = [
    ...weigh(formula, batch).map(({ shade, grams }) => ({ name: shade, grams, color: shadeColor(shade) })),
    { name: "Developer", grams: batch, color: developerColor },
  ];
  return (
    <div aria-hidden="true" className="relative mx-auto h-42 w-50">
      <div className="absolute inset-x-4 bottom-14 flex h-26 flex-col-reverse overflow-hidden border-2 border-t-0 border-(--app-foreground)/20 bg-(--app-idle) [border-radius:0_0_50%_50%/0_0_85%_85%]">
        {layers.map(({ grams, color }, index) => (
          <span
            key={index}
            className="h-(--fill) shrink-0 transition-[height,background-color] duration-500 ease-out"
            style={{ backgroundColor: color, "--fill": `${(grams / (heaviest * 2)) * 94}%` } as CSSProperties}
          />
        ))}
      </div>
      <span className="absolute inset-x-3 bottom-12 h-2 rounded-full bg-[#c9c5d0] dark:bg-[#8f8b98]" />
      <div className="absolute inset-x-0 bottom-0 grid h-12.5 place-items-center rounded-xl bg-[#2b2730] dark:bg-[#0f0d11]">
        <span className="min-w-24 rounded-[6px] bg-[#cfe6d3] px-3 py-1 text-right font-mono text-base font-bold text-[#17301d] tabular-nums">{batch * 2} g</span>
      </div>
    </div>
  );
}

function Weight({ name, grams, color }: { name: string; grams: number; color: string }) {
  return (
    <li className="flex items-center gap-3 py-2.5">
      <span aria-hidden="true" className="size-4.5 shrink-0 rounded-full ring-1 ring-black/15 transition-colors duration-500" style={{ backgroundColor: color }} />
      <span className="flex-1">{name}</span>
      <b className="text-base tabular-nums">{grams} g</b>
    </li>
  );
}
