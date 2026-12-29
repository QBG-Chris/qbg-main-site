"use client";

import { Fragment, useRef, useState } from "react";
import { Package, RotateCcw } from "lucide-react";
import { cn } from "@/lib/utils";
import BackbarShelf from "./backbar-shelf";
import { colorVisits, costOf, openingStock, productOf, products, runningLow, takeFormula, type ColorVisit, type Product } from "./backbar-stock";
import { dollars } from "./finance-month";
import VisitRow from "./visit-row";

/** How many are bought when something is restocked. */
const bought = 2;
const help = "Check someone out and watch the shelf.";
const panelClass = "blendiq-app rounded-2xl border border-(--app-border) bg-(--app-card)! px-4 pt-4 pb-1 text-sm leading-[1.4]";
const listed = new Intl.ListFormat("en-US");

/** Checking a client out takes their formula off the shelf, and what runs low goes on the shopping list. */
export default function BackbarDemo() {
  const [stock, setStock] = useState(openingStock);
  const [done, setDone] = useState<string[]>([]);
  const [news, setNews] = useState(help);
  const list = useRef<HTMLHeadingElement>(null);
  const low = runningLow(stock);

  function checkOut({ client, formula }: ColorVisit) {
    const next = takeFormula(stock, formula);
    const added = runningLow(next).filter((product) => !low.includes(product)).map(({ name }) => name);
    setStock(next);
    setDone([...done, client]);
    setNews(
      `${client.split(" ")[0]}’s color used ${dollars(costOf(formula))} of product.` +
        (added.length ? ` ${listed.format(added)} went on your shopping list.` : ""),
    );
  }

  function restock({ id, name, lowAt }: Product) {
    const count = Math.round((stock[id] + bought) * 100) / 100;
    setStock({ ...stock, [id]: count });
    setNews(`${name} restocked. You have ${count} now${count > lowAt ? ", so it’s off your list" : ""}.`);
    // The button goes with its row, so keyboard users continue from the top of the list.
    list.current?.focus({ preventScroll: true });
  }

  function startOver() {
    setStock(openingStock);
    setDone([]);
    setNews(help);
  }

  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-x-12 gap-y-4">
        <h3 className="blendiq-demo-heading">A shelf that keeps count</h3>
        <p className="max-w-md text-lg leading-8 text-pretty text-foreground/75">
          Check a client out and Backbar Butler takes their formula off your shelf, adds up what it cost you, and lists what to
          buy. It comes with Plus.
        </p>
      </div>

      {/* On a small screen the shelf is right under the visits, so it's in sight when one is checked out. */}
      <div className="mt-7 grid grid-cols-1 gap-x-5 gap-y-4 lg:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)]">
        <div className={panelClass}>
          <h4 className="text-[15px] font-bold">Color visits</h4>
          <ul className="divide-y divide-(--app-border)">
            {colorVisits.map((visit) => {
              const isDone = done.includes(visit.client);
              return (
                <VisitRow
                  key={visit.client}
                  initials={visit.initials}
                  client={visit.client}
                  detail={visit.service}
                  isDone={isDone}
                  done="Done"
                  onCheckOut={() => checkOut(visit)}
                >
                  {/* Both take up room, so the rows stay where they are. */}
                  <div className="grid text-[13px]">
                    <p className={cn("col-start-1 row-start-1", isDone && "invisible")}>
                      {visit.formula.map(([id, amount], index) => (
                        <Fragment key={id}>
                          {index > 0 && " "}
                          <span className="whitespace-nowrap">
                            {amount} {productOf(id).unit} {productOf(id).name}{index < visit.formula.length - 1 && " ·"}
                          </span>
                        </Fragment>
                      ))}
                    </p>
                    <p className={cn("col-start-1 row-start-1 font-semibold", !isDone && "invisible")}>
                      Products used cost {dollars(costOf(visit.formula))}
                    </p>
                  </div>
                </VisitRow>
              );
            })}
          </ul>
        </div>

        <BackbarShelf products={products} stock={stock} className="grid-cols-4 lg:-order-1 lg:col-span-2 lg:-mb-2 lg:grid-cols-8" />

        <div className={panelClass}>
          <h4 ref={list} tabIndex={-1} className="text-[15px] font-bold outline-none">Shopping list</h4>
          <p className="text-[13px] text-(--app-muted)">Products go here on their own when they reach your low-stock number.</p>
          <ul className="mt-1.5 divide-y divide-(--app-border)">
            {low.map((product) => (
              <li key={product.id} className="flex items-center gap-3 py-2 motion-safe:animate-in motion-safe:duration-300 motion-safe:fade-in motion-safe:slide-in-from-top-2">
                <Package aria-hidden="true" className="size-5 shrink-0 text-(--app-accent)" />
                <div className="min-w-0 flex-1">
                  <p className="font-semibold">{product.name}</p>
                  <p className="text-[13px] text-(--app-muted)">{stock[product.id]} left · {product.type}</p>
                </div>
                <button
                  type="button"
                  aria-label={`Restock ${product.name}`}
                  onClick={() => restock(product)}
                  className="min-h-11 shrink-0 cursor-pointer rounded-[10px] px-3 font-bold text-(--app-on-selected) transition-colors hover:bg-(--app-selected)"
                >
                  Restock
                </button>
              </li>
            ))}
          </ul>
          {!low.length && <p className="py-3 text-(--app-muted)">Nothing is low right now.</p>}
        </div>
      </div>

      <div className="mt-5 flex flex-wrap items-center justify-between gap-x-8 gap-y-3">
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
