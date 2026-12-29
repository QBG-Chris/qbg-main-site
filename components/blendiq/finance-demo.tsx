"use client";

import { useState } from "react";
import { Check, PiggyBank, Plus, RotateCcw } from "lucide-react";
import { cn } from "@/lib/utils";
import { appCardClass } from "./app-ui";
import { dollars, incomeFrom, monthSoFar, newExpenses, serviceProfits, setAside, today, visitsToday } from "./finance-month";
import RollingAmount from "./rolling-amount";
import VisitRow from "./visit-row";

/** Where the card leaves off: half of today's clients have gone home. */
const openingVisits = ["Bella Moreno", "Dana Kowalski"];
const openingRate = 20;
const views = ["Overview", "Profit by service"];
const help = "Check out Amara and see what changes.";
const labelClass = "font-bold";

/** January so far. Checking people out, adding expenses and changing the tax rate all move the same numbers. */
export default function FinanceDemo() {
  const [done, setDone] = useState(openingVisits);
  const [added, setAdded] = useState<string[]>([]);
  const [rate, setRate] = useState(openingRate);
  const [view, setView] = useState(0);
  const [news, setNews] = useState(help);
  const month = monthSoFar(done, added);

  function toggleExpense(name: string, amount: number) {
    const isAdded = added.includes(name);
    setAdded(isAdded ? added.filter((other) => other !== name) : [...added, name]);
    setNews(isAdded ? `${name} is off January’s expenses.` : `${name}, ${dollars(amount)}, is in January’s expenses.`);
  }

  function startOver() {
    setDone(openingVisits);
    setAdded([]);
    setRate(openingRate);
    setNews(help);
  }

  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-x-12 gap-y-4">
        <h3 className="blendiq-demo-heading xl:max-w-lg!">Know what you really made</h3>
        <p className="max-w-lg text-lg leading-8 text-pretty text-white/75">
          Finished visits count as income by themselves. Add what you spend, and see your profit and what to set aside for taxes.
          It’s on every plan, Free included.
        </p>
      </div>

      {/* On a small screen the numbers are between the visits and the rest, so they're in sight when either changes. */}
      <div className="mt-9 grid grid-cols-1 items-start gap-x-10 gap-y-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)] lg:grid-rows-[auto_1fr] lg:gap-y-7 xl:gap-x-14">
        <div className="blendiq-app rounded-2xl border border-(--app-border) bg-(--app-card)! px-4 pt-4 pb-1 text-sm leading-[1.4]">
          <h4 className="text-[15px] font-bold">Today, January {today}</h4>
          <ul className="divide-y divide-(--app-border)">
            {visitsToday.map((visit) => {
              const amount = `+${dollars(incomeFrom(visit))}`;
              return (
                <VisitRow
                  key={visit.client}
                  initials={visit.initials}
                  client={visit.client}
                  detail={`${visit.service} · ${visit.paid}`}
                  isDone={done.includes(visit.client)}
                  done={amount}
                  onCheckOut={() => {
                    setDone([...done, visit.client]);
                    setNews(`${visit.client.split(" ")[0]}’s visit and tip added ${dollars(incomeFrom(visit))} to January.`);
                  }}
                />
              );
            })}
          </ul>
        </div>

        <div className="space-y-7 max-lg:order-1 max-lg:mt-2">
          <div>
            <p id="finance-expense-label" className={labelClass}>Add an expense</p>
            <div role="group" aria-labelledby="finance-expense-label" className="mt-3 flex flex-wrap gap-2">
              {newExpenses.map(({ name, amount }) => {
                const isAdded = added.includes(name);
                const Icon = isAdded ? Check : Plus;
                return (
                  <button
                    key={name}
                    type="button"
                    aria-pressed={isAdded}
                    onClick={() => toggleExpense(name, amount)}
                    className={cn(
                      "flex min-h-11 cursor-pointer items-center gap-2 rounded-full border px-4 text-sm font-semibold transition-colors",
                      isAdded ? "border-white bg-white text-[#0c2724]" : "border-white/25 hover:bg-white/10",
                    )}
                  >
                    <Icon aria-hidden="true" className="size-4" />
                    {name} <span className="tabular-nums opacity-75">${amount}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <p className="flex items-baseline justify-between gap-4">
              <label htmlFor="finance-tax-rate" className={labelClass}>Save for income tax</label>
              <span aria-hidden="true" className="text-xl font-extrabold tabular-nums">{rate}%</span>
            </p>
            <input
              id="finance-tax-rate"
              type="range"
              min={0}
              max={40}
              value={rate}
              onChange={(event) => setRate(event.currentTarget.valueAsNumber)}
              aria-valuetext={`${rate}% of your profit`}
              className="mt-2 h-11 w-full cursor-pointer accent-[#5eead4]"
            />
          </div>
        </div>

        <div className="blendiq-app rounded-2xl border border-(--app-border) p-3.5 text-sm leading-[1.4] sm:p-5 lg:col-start-2 lg:row-span-2 lg:row-start-1">
          <div role="group" aria-label="Finance Tracker" className="grid grid-cols-2 rounded-[10px] bg-(--app-idle) p-1 text-[13px] font-semibold">
            {views.map((label, index) => (
              <button
                key={label}
                type="button"
                aria-pressed={index === view}
                onClick={() => setView(index)}
                className={cn(
                  "min-h-10 cursor-pointer rounded-[7px] transition-colors",
                  index === view ? "bg-(--app-selected) text-(--app-on-selected)" : "text-(--app-muted) hover:text-(--app-foreground)",
                )}
              >
                {label}
              </button>
            ))}
          </div>
          {/* Both take up room, so the page stays where it is when the view changes. */}
          <div className="mt-3 grid grid-cols-1">
            <div className={cn("col-start-1 row-start-1 space-y-3", view !== 0 && "invisible")}><Overview month={month} rate={rate} /></div>
            <div className={cn("col-start-1 row-start-1", view !== 1 && "invisible")}><ServiceProfits done={done} /></div>
          </div>
        </div>
      </div>

      <div className="mt-6 flex flex-wrap items-center justify-between gap-x-8 gap-y-3">
        <p role="status" className="text-white/75">{news}</p>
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

/** The tallest bar there's room for, a little more than today can reach. */
const tallest = 560;
const heightOf = (amount: number) => `${(amount / tallest) * 100}%`;

function Overview({ month: { days, income, expenses, profit }, rate }: { month: ReturnType<typeof monthSoFar>; rate: number }) {
  return (
    <>
      <div className={cn(appCardClass, "border-(--app-income) px-4 py-3.5")}>
        <p className="font-semibold">Net profit, January</p>
        <RollingAmount amount={profit} className="text-[34px] leading-tight font-bold tracking-tight text-(--app-income)" />
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div className={cn(appCardClass, "px-3.5 py-3")}>
          <p className="text-[13px] font-semibold">Income</p>
          <RollingAmount amount={income} className="text-lg font-bold text-(--app-income)" />
        </div>
        <div className={cn(appCardClass, "px-3.5 py-3")}>
          <p className="text-[13px] font-semibold">Expenses</p>
          <RollingAmount amount={expenses} className="text-lg font-bold text-(--app-expense)" />
        </div>
      </div>
      <div className={cn(appCardClass, "px-3.5 py-3")}>
        <div className="flex flex-wrap justify-between gap-x-4 gap-y-1 text-[13px]">
          <p className="font-semibold">Day by day</p>
          <p aria-hidden="true" className="flex items-center gap-3 text-xs text-(--app-muted)">
            <span className="flex items-center gap-1.5"><span className="size-2 rounded-full bg-(--app-income)" />Income</span>
            <span className="flex items-center gap-1.5"><span className="size-2 rounded-full bg-(--app-expense)" />Expenses</span>
          </p>
        </div>
        <div
          role="img"
          aria-label={`Income and expenses for each day. Today has ${dollars(days[today - 1].income)} of income and ${dollars(days[today - 1].expenses)} of expenses.`}
          className="mt-3 grid grid-cols-12 text-center text-[11px] text-(--app-muted) tabular-nums"
        >
          {days.map((day) => (
            <div key={day.day}>
              <div className="flex h-32 items-end justify-center gap-0.5 border-b border-(--app-border)">
                <span className="w-[36%] max-w-3.5 rounded-t-[3px] bg-(--app-income) transition-[height] duration-700 ease-pop" style={{ height: heightOf(day.income) }} />
                <span className="w-[36%] max-w-3.5 rounded-t-[3px] bg-(--app-expense) transition-[height] duration-700 ease-pop" style={{ height: heightOf(day.expenses) }} />
              </div>
              <p className={cn("pt-1.5", day.day === today && "font-bold text-(--app-foreground)")}>{day.day}</p>
            </div>
          ))}
        </div>
      </div>
      <div className={cn(appCardClass, "flex items-center gap-3 px-4 py-3")}>
        <PiggyBank aria-hidden="true" className="size-5 shrink-0 text-(--app-accent) max-sm:hidden" />
        <div className="min-w-0 flex-1">
          <p className="font-semibold">Set aside for taxes</p>
          <p className="text-xs text-(--app-muted)">{rate}% of your {dollars(profit)} net profit. This is an estimate, not tax advice.</p>
        </div>
        <RollingAmount amount={setAside(profit, rate)} className="text-lg font-bold text-(--app-on-selected)" />
      </div>
    </>
  );
}

/** Services stay in one order for screen readers and move into place by rank, so they can pass each other. */
const serviceNames = serviceProfits([]).map(({ service }) => service);

function ServiceProfits({ done }: { done: readonly string[] }) {
  const ranked = serviceProfits(done);
  return (
    <>
      <p className="text-[13px] text-(--app-muted)">What each service earned, less the products used. Tips and retail aren’t included.</p>
      <ul className="relative mt-3 h-[26.5rem] sm:h-[25.5rem]">
        {serviceNames.map((name) => {
          const rank = ranked.findIndex(({ service }) => service === name);
          const { visits, earned, products, profit, hourly } = ranked[rank];
          return (
            <li
              key={name}
              className={cn(appCardClass, "absolute inset-x-0 top-0 flex h-25 items-center gap-3 px-3.5 transition-[translate] duration-600 ease-in-out sm:h-24")}
              style={{ translate: `0 calc(${rank} * (100% + 0.5rem))` }}
            >
              <div className="min-w-0 flex-1">
                <p className="font-bold">{name}</p>
                <p className="mt-0.5 text-xs text-(--app-muted)">{visits} visits · {dollars(earned)} earned · {dollars(products)} products</p>
              </div>
              <div className="shrink-0 text-right">
                <RollingAmount amount={profit} className="text-base font-bold" />
                <p className="text-xs text-(--app-muted) tabular-nums">{dollars(hourly)} an hour</p>
              </div>
            </li>
          );
        })}
      </ul>
    </>
  );
}
