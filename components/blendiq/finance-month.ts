import { colorVisits, costOf } from "./backbar-stock";

/**
 * January in the finance demo, up to Tuesday the 12th. Once today's visits are checked out it comes to
 * what the day demo's Finance Tracker shows. Keep the math the same as the app's `service_profit.dart`
 * and `tax_estimate.dart`.
 */
const formatter = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" });
export const dollars = (amount: number) => formatter.format(amount);

export const today = 12;

const productsFor = (client: string) => costOf(colorVisits.find((visit) => visit.client === client)!.formula);

/** What each service takes, and how many of them were done before today. */
const services = [
  { service: "Balayage + Gloss", price: 200, minutes: 150, products: productsFor("Amara Whitfield"), visits: 3 },
  { service: "Root touch-up", price: 110, minutes: 90, products: productsFor("Dana Kowalski"), visits: 5 },
  { service: "Haircut", price: 80, minutes: 45, products: 0, visits: 6 },
  { service: "Blowout", price: 60, minutes: 45, products: 0, visits: 2 },
];

export const visitsToday = [
  { initials: "BM", client: "Bella Moreno", service: "Haircut", paid: "Cash", price: 80, tip: 16 },
  { initials: "DK", client: "Dana Kowalski", service: "Root touch-up", paid: "Card", price: 110, tip: 22 },
  { initials: "AW", client: "Amara Whitfield", service: "Balayage + Gloss", paid: "Card", price: 200, tip: 40 },
  { initials: "CA", client: "Chloe Anders", service: "Blowout", paid: "Card", price: 60, tip: 12 },
];

export type Expense = { name: string; amount: number; day: number };
export const savedExpenses: Expense[] = [
  { name: "Chair rent", amount: 350, day: 2 }, { name: "Color order", amount: 118, day: 5 }, { name: "Parking", amount: 44, day: 8 },
];
/** Ones to add, all from today. */
export const newExpenses: Expense[] = [
  { name: "Gloves and foils", amount: 38, day: today }, { name: "Shear sharpening", amount: 45, day: today }, { name: "New dryer", amount: 189, day: today },
];

/** Services, tips and retail on the days before today. */
const earlierIncome: Record<number, number> = { 2: 312, 5: 286, 6: 398, 7: 344, 8: 452, 9: 364 };

const sum = (amounts: number[]) => amounts.reduce((total, amount) => total + amount, 0);
export const incomeFrom = ({ price, tip }: { price: number; tip: number }) => price + tip;

/** The month so far. `done` has the clients checked out today, and `added` the names of the new expenses. */
export function monthSoFar(done: readonly string[], added: readonly string[]) {
  const visits = visitsToday.filter(({ client }) => done.includes(client));
  const expenses = [...savedExpenses, ...newExpenses.filter(({ name }) => added.includes(name))];
  const days = Array.from({ length: today }, (_, index) => {
    const day = index + 1;
    return {
      day,
      income: day === today ? sum(visits.map(incomeFrom)) : earlierIncome[day] ?? 0,
      expenses: sum(expenses.filter((expense) => expense.day === day).map(({ amount }) => amount)),
    };
  });
  const income = sum(days.map((day) => day.income));
  const spent = sum(days.map((day) => day.expenses));
  return { days, income, expenses: spent, profit: income - spent };
}

/** The share of the profit to put aside for income tax. */
export const setAside = (profit: number, percent: number) => (profit > 0 ? Math.round(profit * percent) / 100 : 0);

/** What each service earned less the products it used, most profitable first. Tips aren't counted. */
export function serviceProfits(done: readonly string[]) {
  return services
    .map(({ service, price, minutes, products, visits: earlier }) => {
      const visits = earlier + visitsToday.filter((visit) => visit.service === service && done.includes(visit.client)).length;
      const profit = visits * (price - products);
      return { service, visits, earned: visits * price, products: visits * products, profit, hourly: profit / ((visits * minutes) / 60) };
    })
    .sort((a, b) => b.profit - a.profit);
}
