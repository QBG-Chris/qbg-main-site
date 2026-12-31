import { ArrowDownLeft, ArrowUpRight, Calendar, ChevronLeft, ChevronRight, CircleCheck, PiggyBank, RefreshCw, type LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";
import { appCardClass } from "./app-ui";
import { dollars, setAside, today, type monthSoFar } from "./finance-month";
import RollingAmount from "./rolling-amount";

/** The tallest bar there's room for, a little more than today can reach. */
const tallest = 560;
const heightOf = (amount: number) => `${(amount / tallest) * 100}%`;
const [incomeColor, expenseColor] = ["#5eead4", "#fda4af"];

/** The month at the top of the app's Finance Tracker, deep teal in either theme. */
export default function FinanceStage({ month: { days, income, expenses, profit }, className }: { month: ReturnType<typeof monthSoFar>; className?: string }) {
  return (
    <div className={cn("rounded-[28px] border border-white/15 bg-[#0c2724] bg-[radial-gradient(110%_110%_at_100%_100%,#14b8a63d,transparent)] p-3 text-white", className)}>
      <p className="flex h-10 items-center justify-between px-2 font-semibold">
        <ChevronLeft aria-hidden="true" className="size-5" />
        <span className="flex items-center gap-2"><Calendar aria-hidden="true" className="size-4 text-[#e78ab1]" />January 2027</span>
        <ChevronRight aria-hidden="true" className="size-5" />
        <RefreshCw aria-hidden="true" className="size-5 text-[#e78ab1]" />
      </p>
      <div className="px-2.5 pt-1.5">
        <p className="flex items-center justify-between font-semibold">Net profit<CircleCheck aria-hidden="true" className="size-4.5 text-[#5eead4]" /></p>
        <RollingAmount amount={profit} className="text-[2.5rem] leading-[1.15] font-extrabold tracking-[-0.04em] text-[#5eead4]" />
      </div>
      <div
        role="img"
        aria-label={`Income and expenses for each day. Today has ${dollars(days[today - 1].income)} of income and ${dollars(days[today - 1].expenses)} of expenses.`}
        className="mx-1 mt-2 grid h-20 grid-cols-12 border-b border-white/20"
      >
        {days.map(({ day, income: earned, expenses: spent }) => (
          <span key={day} className="flex items-end justify-center gap-0.5">
            {[[earned, incomeColor], [spent, expenseColor]].map(([amount, color]) => (
              <span key={color} className="w-[34%] max-w-3 rounded-t-[3px] transition-[height] duration-700 ease-pop" style={{ height: heightOf(Number(amount)), backgroundColor: String(color) }} />
            ))}
          </span>
        ))}
      </div>
      <div className="mt-3 grid grid-cols-2 gap-2">
        <Total icon={ArrowDownLeft} label="Income" amount={income} color={incomeColor} />
        <Total icon={ArrowUpRight} label="Expenses" amount={expenses} color={expenseColor} />
      </div>
    </div>
  );
}

function Total({ icon: Icon, label, amount, color }: { icon: LucideIcon; label: string; amount: number; color: string }) {
  return (
    <div className="rounded-[20px] border border-white/12 bg-white/9 px-3 py-2.5">
      <p className="flex items-center justify-between font-semibold">{label}<Icon aria-hidden="true" className="size-4" style={{ color }} /></p>
      <span style={{ color }}><RollingAmount amount={amount} className="text-lg font-bold tracking-tight" /></span>
    </div>
  );
}

export function TaxCard({ profit, rate }: { profit: number; rate: number }) {
  return (
    <div className={cn(appCardClass, "flex items-center gap-3 p-3")}>
      <PiggyBank aria-hidden="true" className="size-5.5 shrink-0 text-(--app-accent)" />
      <div className="min-w-0 flex-1">
        <p className="font-semibold">Set aside for taxes</p>
        <p className="text-[13px] text-(--app-muted)">{rate}% of your {dollars(profit)} net profit. This is an estimate, not tax advice.</p>
      </div>
      <RollingAmount amount={setAside(profit, rate)} className="text-xl font-extrabold tracking-[-0.5px] text-(--app-accent)" />
    </div>
  );
}
