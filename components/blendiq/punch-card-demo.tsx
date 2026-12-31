"use client";

import { useState } from "react";
import { Gift, RotateCcw } from "lucide-react";
import { cn } from "@/lib/utils";
import { AppAvatar, appButtonClass } from "./app-ui";
import { dollars, visitsToday } from "./finance-month";
import {
  blowoutCard, discountOn, offerOf, punchesAfter, rewardLabel, rewards, type PunchCard,
} from "./punch-card";
import PunchCardFace from "./punch-card-face";
import RollingAmount from "./rolling-amount";

const { initials, client, service, price } = visitsToday.find((visit) => visit.service === "Blowout")!;
const firstName = client.split(" ")[0];
/** Two checkouts away from a full card. */
const openingPunches = 7;
const [fewest, most] = [3, 15];
const help = `Check ${firstName} out and watch the card.`;
const day = new Intl.DateTimeFormat("en-US", { weekday: "short", month: "short", day: "numeric", timeZone: "UTC" });
/** A blowout every Tuesday, from the day of the other demos. */
const dayOf = (week: number) => day.format(Date.UTC(2027, 0, 12 + week * 7));

const cards = {
  blowouts: { label: "Blowouts", name: blowoutCard.name, services: blowoutCard.services },
  any: { label: "Any visit", name: "Regulars card", services: [] },
};

/** Set up a card, then check the same client out until it's full and the reward comes off the price. */
export default function PunchCardDemo() {
  const [card, setCard] = useState(blowoutCard);
  const [balance, setBalance] = useState(openingPunches);
  const [week, setWeek] = useState(0);
  const [isUsed, setIsUsed] = useState(false);
  const [news, setNews] = useState(help);

  // A reward that's on the visit has already taken its punches.
  const punches = isUsed ? balance - card.punches : balance;
  const isFull = punches >= card.punches;
  const discount = discountOn(price, card.reward);
  const total = isUsed ? price - discount : price;

  function change(changes: Partial<PunchCard>) {
    setCard({ ...card, ...changes });
    setIsUsed(false);
  }

  function checkOut() {
    const next = punchesAfter(balance, card, isUsed);
    setBalance(next);
    setWeek(week + 1);
    setIsUsed(false);
    setNews(
      isUsed ? `${firstName} saved ${dollars(discount)}, and the card starts over.`
        : next === card.punches ? `That fills the card. ${firstName}’s reward is ready for the next visit.`
        : `The visit added a punch. ${firstName} has ${next} now.`,
    );
  }

  function startOver() {
    setCard(blowoutCard);
    setBalance(openingPunches);
    setWeek(0);
    setIsUsed(false);
    setNews(help);
  }

  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-x-12 gap-y-4">
        <h3 className="blendiq-demo-heading xl:max-w-lg!">A reason to come back</h3>
        <p className="max-w-lg text-lg leading-8 text-pretty text-white/80">
          Make a punch card and choose what a full one is worth. Every visit you check out adds a punch, so there’s no paper card
          to lose. It comes with Pro.
        </p>
      </div>

      <div className="mt-9 grid grid-cols-1 items-start gap-x-14 gap-y-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)] xl:gap-x-20">
        <div className="space-y-7 [--ring:#fff]">
          <div>
            <p className="flex items-baseline justify-between gap-4 font-bold">
              <label htmlFor="punch-card-visits">Visits to fill the card</label>
              <span aria-hidden="true" className="text-xl font-extrabold tabular-nums">{card.punches}</span>
            </p>
            <input
              id="punch-card-visits"
              type="range"
              min={fewest}
              max={most}
              value={card.punches}
              onChange={(event) => change({ punches: event.currentTarget.valueAsNumber })}
              aria-valuetext={`${card.punches} visits`}
              className="mt-1 h-11 w-full cursor-pointer accent-white"
            />
          </div>
          <Choices
            label="A full card is worth"
            choices={rewards.map((reward) => ({ label: rewardLabel(reward), isChosen: reward === card.reward, choose: () => change({ reward }) }))}
          />
          <Choices
            label="What counts"
            choices={Object.values(cards).map(({ label, name, services }) => ({ label, isChosen: name === card.name, choose: () => change({ name, services }) }))}
          />
          <div>
            <p className="font-bold">On your booking page</p>
            {/* The booking site's own light look, as in the booking page demo. */}
            <div className="mt-3 rounded-xl border border-black/10 bg-white p-4 text-sm text-[#1d1b20]">
              <p className="flex items-center gap-2 font-semibold"><Gift aria-hidden="true" className="size-4 shrink-0 text-[#d4276d]" />For regulars</p>
              <p className="mt-3 font-medium">{card.name}</p>
              <p className="mt-0.5 leading-6 text-[#625e68]">{offerOf(card)}</p>
            </div>
          </div>
        </div>

        <div className="max-lg:order-first">
          <PunchCardFace
            card={card}
            filled={Math.min(Math.max(punches, 0), card.punches)}
            className="relative mx-auto w-full max-w-96 [--place:3.8rem] [--places:10.25rem] sm:-rotate-2"
          />
          <div className="blendiq-app relative mx-auto mt-5 max-w-lg rounded-2xl border border-(--app-border) bg-(--app-card)! p-4 text-sm leading-[1.4] shadow-xl shadow-black/20 sm:p-5">
            <div className="flex items-center gap-3">
              <AppAvatar>{initials}</AppAvatar>
              <div className="min-w-0 flex-1">
                <p className="font-bold">{client}</p>
                <p className="text-[13px] text-(--app-muted)">{service}</p>
              </div>
              <p className="font-semibold">{dayOf(week)}</p>
            </div>

            <div className="mt-4 flex min-h-17.5 items-center gap-3 rounded-[10px] border border-(--app-accent)/25 bg-(--app-accent)/7 p-3">
              <span className="grid size-9 shrink-0 place-items-center rounded-[8px] bg-(--app-selected) text-(--app-on-selected)">
                <Gift aria-hidden="true" className="size-4.5" />
              </span>
              <div className="min-w-0 flex-1">
                <p className="font-bold">
                  {isUsed ? `${dollars(discount)} off` : isFull ? "Reward ready" : `${punches} of ${card.punches} punches`}
                </p>
                <p className="text-[13px] text-(--app-muted)">
                  {isUsed ? card.name : isFull ? rewardLabel(card.reward) : "This visit adds one"}
                </p>
              </div>
              {(isFull || isUsed) && (
                <button
                  type="button"
                  onClick={() => setIsUsed(!isUsed)}
                  className={cn(
                    "min-h-11 shrink-0 cursor-pointer rounded-[10px] px-4 font-bold transition-colors",
                    isUsed ? "text-(--app-on-selected) hover:bg-(--app-selected)" : "bg-(--app-accent) text-(--app-on-accent)",
                  )}
                >
                  {isUsed ? "Remove" : "Use"}
                </button>
              )}
            </div>

            <p className="mt-4 flex items-baseline justify-between text-base font-bold">
              Total
              <span className="flex items-baseline gap-2.5">
                {isUsed && <s className="text-sm font-normal text-(--app-muted) tabular-nums">{dollars(price)}</s>}
                <RollingAmount amount={total} className="text-2xl tracking-tight" />
              </span>
            </p>
            <button type="button" onClick={checkOut} className={cn(appButtonClass, "mt-3 w-full cursor-pointer")}>
              Check out {firstName}
            </button>
          </div>
        </div>
      </div>

      <div className="mt-7 flex flex-wrap items-center justify-between gap-x-8 gap-y-3 [--ring:#fff]">
        <p role="status" className="text-white/80">{news}</p>
        <button
          type="button"
          onClick={startOver}
          className="flex min-h-11 cursor-pointer items-center gap-2 rounded-full border border-white/25 px-4.5 text-sm font-semibold transition-colors hover:bg-white/10"
        >
          <RotateCcw aria-hidden="true" className="size-4" />
          Start over
        </button>
      </div>
    </>
  );
}

function Choices({ label, choices }: { label: string; choices: { label: string; isChosen: boolean; choose: () => void }[] }) {
  return (
    <div role="group" aria-label={label}>
      <p aria-hidden="true" className="font-bold">{label}</p>
      <div className="mt-3 flex flex-wrap gap-2">
        {choices.map(({ label: choice, isChosen, choose }) => (
          <button
            key={choice}
            type="button"
            aria-pressed={isChosen}
            onClick={choose}
            className={cn(
              "min-h-11 cursor-pointer rounded-full border px-4 text-sm font-semibold transition-colors",
              isChosen ? "border-white bg-white text-[#8f1747]" : "border-white/30 hover:bg-white/10",
            )}
          >
            {choice}
          </button>
        ))}
      </div>
    </div>
  );
}
