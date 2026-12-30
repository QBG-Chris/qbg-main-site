import Image from "next/image";
import Link from "next/link";
import { Check, Minus } from "lucide-react";
import ApplyButton from "@/components/blendiq/apply-button";
import { BillingSwitch, PlanPeriod, PlanPrice } from "@/components/blendiq/billing-switch";
import LevelBands from "@/components/blendiq/level-bands";
import { checkoutPath, FREE_ACCOUNTS, PAID_PLANS, PLANS, seatPriceOf } from "@/lib/plan";
import { COMPARISON, isSame, type ComparisonRow, type PlanValue } from "@/lib/plan-comparison";
import { createPageMetadata } from "@/lib/seo";
import { cn } from "@/lib/utils";
import blendiqIcon from "@/public/email/auth/blendiq-icon.png";

export const metadata = createPageMetadata({
  title: "Compare BlendIQ Plans",
  description:
    "See what’s in BlendIQ Free, Pro and Teams side by side: client photos, online booking, waitlist, backbar, automatic texts, salon teams and more.",
  path: "/blend-iq/compare-plans",
});

const columns = [
  { name: "Free", price: "$0", per: "forever" },
  ...PAID_PLANS.map((plan) => ({ name: PLANS[plan].name, price: <PlanPrice plan={plan} />, per: <PlanPeriod plan={plan} /> })),
];

const changes = [
  ["Moving up", "Pro starts as soon as you pay. For Teams, turn it on for your salon under Billing. If you have Pro by then, it ends and we refund the time you haven’t used."],
  ["Moving down or canceling", "You keep the plan you have until the end of the time you’ve paid for."],
  ["What you’ve saved", "Your clients, photos, documents, receipts and stock all stay, and you can still open them. You just can’t add more than your new plan has room for."],
  ["Growing your team", `Teams includes you and 1 bookable team member. Each one after that is ${seatPriceOf("month")} a month, or ${seatPriceOf("year")} a year, on the same bill. Up to ${FREE_ACCOUNTS} people who don’t take clients are free, and booth renters can keep a Pro plan of their own instead of using a seat.`],
];

/**
 * Every row is a grid of its own, so on a phone a feature's name can sit above its three values. That
 * takes away what a browser knows about a table, so each part says its role.
 */
const rowClass = "grid grid-cols-3 md:grid-cols-[minmax(0,1.75fr)_repeat(3,minmax(0,1fr))]";

function Value({ value }: { value: PlanValue }) {
  if (typeof value === "string") return value;
  const Icon = value ? Check : Minus;
  return (
    <>
      <Icon aria-hidden="true" strokeWidth={value ? 2.75 : 2} className={cn("size-5.5", !value && "text-muted-foreground/60")} />
      <span className="sr-only">{value ? "Included" : "Not included"}</span>
    </>
  );
}

function Row({ row }: { row: ComparisonRow }) {
  return (
    <tr
      role="row"
      className={cn(
        rowClass,
        "border-t border-border transition-colors hover:bg-muted/50",
        isSame(row) && "group-has-[#only-differences:checked]/plans:hidden",
      )}
    >
      <th role="rowheader" scope="row" className="col-span-3 px-5 pt-5 text-left font-normal md:col-span-1 md:py-5 md:pr-6 md:pl-8">
        <span className="block font-bold">{row.name}</span>
        <span className="mt-1 block text-sm leading-6 text-pretty text-muted-foreground">{row.detail}</span>
      </th>
      {row.values.map((value, index) => (
        <td
          key={columns[index].name}
          role="cell"
          className={cn(
            "flex items-center justify-center px-1 pt-3 pb-5 text-center text-[0.9375rem] font-bold tabular-nums md:px-3 md:py-5 md:text-base",
            index === 2 && "text-primary md:bg-primary/6",
          )}
        >
          <Value value={value} />
        </td>
      ))}
    </tr>
  );
}

export default function ComparePlansPage() {
  return (
    <main className="group/plans group/prices">
      <section className="qbg-container pt-10 pb-10 sm:pt-14 lg:pb-12">
        <Link href="/blend-iq" className="qbg-rise inline-flex items-center gap-3 rounded-xl">
          <Image src={blendiqIcon} alt="" className="size-11" loading="eager" />
          <span className="text-2xl font-extrabold tracking-tight">BlendIQ</span>
        </Link>
        <h1 className="blendiq-title qbg-rise mt-7 [--rise-delay:80ms]">Compare plans</h1>
        <div className="qbg-rise mt-5 flex flex-wrap items-end justify-between gap-x-12 gap-y-7 [--rise-delay:160ms]">
          <p className="max-w-xl text-lg leading-8 text-pretty text-muted-foreground">
            Free runs your book. Pro adds automatic texts, a waitlist, your stock, and room for every photo, receipt and document. Teams brings in
            your whole salon.
          </p>
          <div className="flex flex-wrap items-center gap-x-8 gap-y-4">
            <BillingSwitch />
            <label className="flex cursor-pointer items-center gap-3 font-semibold">
              {/* The rows look at this themselves, so it works before any JavaScript has loaded. */}
              <input
                id="only-differences"
                type="checkbox"
                role="switch"
                className="relative h-7 w-12 shrink-0 cursor-pointer appearance-none rounded-full bg-input transition-colors before:absolute before:top-1 before:left-1 before:size-5 before:rounded-full before:bg-white before:shadow-sm before:transition-transform checked:bg-primary checked:before:translate-x-5"
              />
              Only show what’s different
            </label>
          </div>
        </div>
      </section>

      <section aria-label="Plan comparison" className="relative pb-16 sm:pb-20 lg:pb-28">
        <div aria-hidden="true" className="absolute inset-x-0 top-0 h-44 md:h-52"><LevelBands /></div>
        <div className="qbg-container qbg-rise relative pt-12 [--rise-delay:240ms] max-sm:px-3 md:pt-16">
          {/* Clipping rounds the corners and, unlike hiding what overflows, lets the plan names stick to the page. */}
          <div data-snow="card" className="overflow-clip rounded-3xl bg-card text-card-foreground ring-1 ring-border">
            <table role="table" className="block">
              <caption className="sr-only">What’s in each BlendIQ plan</caption>
              <thead role="rowgroup" className="sticky top-18 z-10 block bg-[#1e131c] text-white">
                <tr role="row" className={rowClass}>
                  <th role="columnheader" scope="col" className="flex flex-col justify-center px-8 text-left font-normal max-md:sr-only">
                    <span className="text-xl font-extrabold tracking-tight">What you get</span>
                    <span className="mt-0.5 text-sm text-white/75">In US dollars</span>
                  </th>
                  {columns.map(({ name, price, per }, index) => (
                    <th
                      key={name}
                      role="columnheader"
                      scope="col"
                      className={cn("px-1 py-3.5 text-center font-normal md:px-3 md:py-5", index === 2 && "bg-primary text-primary-foreground")}
                    >
                      <span className="block text-sm font-bold md:text-base">{name}</span>
                      <span className="block text-xl font-extrabold tracking-[-0.03em] tabular-nums md:text-3xl">{price}</span>
                      <span className={cn("block text-xs md:text-sm", index < 2 && "text-white/75")}>{per}</span>
                    </th>
                  ))}
                </tr>
              </thead>
              {COMPARISON.map(({ title, rows }) => (
                <tbody
                  key={title}
                  role="rowgroup"
                  className={cn("block", rows.every(isSame) && "group-has-[#only-differences:checked]/plans:hidden")}
                >
                  <tr role="row" className="block border-t border-border bg-muted first:border-t-0">
                    <th role="rowheader" scope="rowgroup" className="block px-5 py-4 text-left text-lg font-extrabold tracking-tight md:px-8">
                      {title}
                    </th>
                  </tr>
                  {rows.map((row) => <Row key={row.name} row={row} />)}
                </tbody>
              ))}
            </table>
          </div>
        </div>
      </section>

      <section aria-labelledby="changes-title" className="border-t border-border bg-card/60 py-16 sm:py-20 lg:py-28">
        <div className="qbg-container grid gap-x-16 gap-y-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.9fr)]">
          <h2 data-reveal id="changes-title" className="blendiq-heading">
            If you change your mind
          </h2>
          <dl data-reveal className="grid gap-x-12 gap-y-9 [--reveal-delay:100ms] sm:grid-cols-2">
            {changes.map(([question, answer]) => (
              <div key={question}>
                <dt className="text-lg font-bold">{question}</dt>
                <dd className="mt-2 leading-7 text-pretty text-muted-foreground">{answer}</dd>
              </div>
            ))}
          </dl>
        </div>
      </section>

      <section aria-labelledby="start-title" className="border-t border-border py-16 sm:py-20 lg:py-24">
        <div data-reveal className="qbg-container flex flex-wrap items-center justify-between gap-x-16 gap-y-8">
          <div className="max-w-xl">
            <h2 id="start-title" className="blendiq-heading">
              BlendIQ is in beta, and applications are open
            </h2>
            <p className="mt-4 leading-7 text-muted-foreground">
              Already have an account? Get{" "}
              {PAID_PLANS.map((plan, index) => (
                <span key={plan}>
                  {index > 0 && " or "}
                  <Link href={checkoutPath({ plan, every: "month" })} className="font-semibold text-primary underline underline-offset-4">
                    {PLANS[plan].name}
                  </Link>
                </span>
              ))}
              .
            </p>
          </div>
          <ApplyButton className="px-7" />
        </div>
      </section>
    </main>
  );
}
