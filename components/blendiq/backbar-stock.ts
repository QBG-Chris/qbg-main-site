import { hairLevels } from "./hair-levels";

/**
 * The backbar in the demo. Keep the math the same as the app's `backbar_butler_services.dart` and
 * `product_cost.dart`: a formula takes its share of each container, rounded to two places.
 */
export type Product = {
  id: string;
  name: string;
  type: string;
  /** On the container itself. */
  label: string;
  shape: "tube" | "tub" | "bottle";
  color: string;
  /** What's in a full one. */
  size: number;
  unit: "g" | "oz";
  /** What the stylist pays for one. */
  cost: number;
  inStock: number;
  /** At or below this many, it goes on the shopping list. */
  lowAt: number;
};

export const products: Product[] = [
  { id: "5n", name: "5 neutral", type: "Color", label: "5N", shape: "tube", color: hairLevels[4].color, size: 60, unit: "g", cost: 9.5, inStock: 2.5, lowAt: 2 },
  { id: "6n", name: "6 neutral", type: "Color", label: "6N", shape: "tube", color: hairLevels[5].color, size: 60, unit: "g", cost: 9.5, inStock: 3.25, lowAt: 2 },
  { id: "copper", name: "Copper", type: "Color", label: "C", shape: "tube", color: "#bd5a2a", size: 4, unit: "oz", cost: 11, inStock: 1, lowAt: 2 },
  { id: "lightener", name: "Lightener", type: "Lightener", label: "500", shape: "tub", color: "#8b9fe0", size: 500, unit: "g", cost: 42, inStock: 1.6, lowAt: 1 },
  { id: "8b", name: "8 beige", type: "Gloss", label: "8B", shape: "tube", color: hairLevels[7].color, size: 60, unit: "g", cost: 10.5, inStock: 2, lowAt: 1 },
  { id: "9g", name: "9 gold", type: "Gloss", label: "9G", shape: "tube", color: "#e3b04b", size: 60, unit: "g", cost: 10.5, inStock: 1.5, lowAt: 1 },
  { id: "20vol", name: "20 vol developer", type: "Developer", label: "20", shape: "bottle", color: "#e58bb0", size: 1000, unit: "g", cost: 14, inStock: 1.18, lowAt: 1 },
  { id: "gloss", name: "Gloss developer", type: "Developer", label: "6", shape: "bottle", color: "#74bdb4", size: 1000, unit: "g", cost: 16, inStock: 1.7, lowAt: 1 },
];
export const productOf = (id: string) => products.find((product) => product.id === id)!;

/** How much of each product, by its id and in its own unit. */
export type Formula = readonly (readonly [id: string, amount: number])[];
export type ColorVisit = { initials: string; client: string; service: string; formula: Formula };

/** Dana's and Amara's formulas are the ones in their Client Vault previews. */
export const colorVisits: ColorVisit[] = [
  { initials: "DK", client: "Dana Kowalski", service: "Root touch-up", formula: [["5n", 30], ["6n", 30], ["20vol", 60]] },
  { initials: "AW", client: "Amara Whitfield", service: "Balayage, Gloss", formula: [["lightener", 60], ["20vol", 120], ["9g", 30], ["8b", 10], ["gloss", 40]] },
  { initials: "PS", client: "Priya Shah", service: "Root touch-up", formula: [["6n", 45], ["20vol", 45]] },
];

const round = (value: number) => Math.round(value * 100) / 100;

export type Stock = Record<string, number>;
export const openingStock: Stock = Object.fromEntries(products.map(({ id, inStock }) => [id, inStock]));

/** What's on the shelf once a formula is mixed. */
export function takeFormula(stock: Stock, formula: Formula): Stock {
  const next = { ...stock };
  for (const [id, amount] of formula) next[id] = Math.max(0, round(next[id] - amount / productOf(id).size));
  return next;
}

/** What the products in a formula cost the stylist. */
export const costOf = (formula: Formula) =>
  round(formula.reduce((sum, [id, amount]) => sum + (amount / productOf(id).size) * productOf(id).cost, 0));

/** The products to buy, lowest stock first. */
export const runningLow = (stock: Stock) =>
  products.filter(({ id, lowAt }) => stock[id] <= lowAt).sort((a, b) => stock[a.id] - stock[b.id]);
