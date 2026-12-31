import { hairLevels } from "./hair-levels";

/**
 * Some of the formulas in the app's `formula_selector_service.dart`. Keep each one, and the math, the
 * same as there. The app writes a formula as ratios, which are all thirtieths.
 */
export const tones = ["Cool", "Neutral", "Warm"] as const;
export type Tone = (typeof tones)[number];
export type Part = readonly [shade: string, parts: number];
export type Formula = {
  name: string;
  parts: readonly Part[];
  /** What goes on before it. */
  pretone?: string;
};

const formula = (name: string, ...parts: Part[]): Formula => ({ name, parts });

const roseSangria = formula("Rose Sangria", ["05RV", 15], ["06VRO", 9], ["Red Kicker", 2], ["Violet Kicker", 4]);
const velvetAsh = formula("Velvet Ash", ["05V", 14], ["05NA", 14], ["Violet Kicker", 2]);
const cosmicKiss = formula("Cosmic Kiss", ["05V", 20], ["06VB", 5], ["Violet Kicker", 5]);
const amberGlow = formula("Amber Glow", ["06WG", 20], ["06AA", 10]);
const cowboyCopper = formula("Cowboy Copper", ["06RB", 15], ["06CB", 15]);
const morningDawn = formula("Morning Dawn", ["06CR", 18], ["06GB", 6], ["06N", 6]);

export type HairColor = { name: string; levels: Record<number, Partial<Record<Tone, readonly Formula[]>>> };
export const hairColors: HairColor[] = [
  {
    name: "Copper",
    levels: {
      6: { Warm: [amberGlow, cowboyCopper, morningDawn] },
      7: {
        Warm: [
          formula("Ginger Ale", ["07C", 25], ["07GB", 5]),
          formula("Ginger Snap", ["07CB", 26], ["Yellow Kicker", 4]),
          formula("Pumpkin Latte", ["07AA", 15], ["07CB", 15]),
          formula("Sherbert Fever", ["07CC", 20], ["07GRO", 10]),
        ],
      },
    },
  },
  {
    name: "Brunette",
    levels: {
      5: {
        Cool: [
          formula("Smoked Lagoon", ["05NA", 26], ["06VB", 4]),
          formula("Iced Coffee", ["05NA", 15], ["05N", 15]),
          velvetAsh, cosmicKiss,
        ],
        Neutral: [
          formula("Iced Mocha", ["05N", 25], ["06NCH", 5]),
          formula("Cloud 9", ["05N", 20], ["05NW", 10]),
          formula("Frosted Espresso", ["05N", 16], ["05NW", 7], ["05V", 7]),
        ],
        Warm: [
          formula("Rich Brown Sugar", ["05G", 15], ["06NW", 15]),
          formula("Bronze Beauty", ["05G", 20], ["05C", 10]),
          formula("Burnt Sienna", ["05RB", 20], ["05C", 10]),
          formula("Wine Stain", ["05RB", 23], ["Red Kicker", 7]),
          formula("Electric Slide", ["05CC", 25], ["Orange Kicker", 5]),
          roseSangria,
        ],
      },
      6: {
        Cool: [
          formula("Carbon Code", ["06ABN", 24], ["06VB", 6]),
          formula("Cool Frequency", ["06NA", 14], ["06ABN", 14], ["05V", 2]),
          formula("Granite Ash", ["06T", 10], ["06NA", 20]),
        ],
        Neutral: [
          formula("Balanced Brew", ["06N", 15], ["06NCH", 15]),
          formula("Hazelnut", ["06N", 22], ["06GI", 8]),
          formula("Sexy Satin", ["06N", 10], ["06NCH", 10], ["06NB", 10]),
        ],
        Warm: [
          formula("Maple Toddy", ["06NB", 23], ["06GI", 7]),
          formula("Hot Toffee", ["06GB", 25], ["06N", 5]),
          formula("Golden Hour", ["06GI", 10], ["06GG", 20]),
          amberGlow, cowboyCopper, morningDawn,
        ],
      },
    },
  },
  {
    name: "Violet",
    levels: {
      4: {
        Cool: [formula("Cosmic Roast", ["04ABN", 25], ["05V", 5])],
        Warm: [
          formula("Lovers Leap", ["04RV", 25], ["Violet Kicker", 5]),
          formula("Dusty Rose", ["04RV", 15], ["04VRO", 15]),
          formula("Pretty n’ Plum", ["04VRO", 14], ["03V", 14], ["Violet Kicker", 2]),
        ],
      },
      5: { Cool: [velvetAsh, cosmicKiss], Warm: [roseSangria] },
    },
  },
  {
    name: "Bronde",
    levels: {
      7: {
        Cool: [
          { ...formula("Forged Steel", ["06T", 15], ["07T", 15]), pretone: "equal parts 07V & 000 on lifted level 8 hair" },
          formula("Smoked Ice", ["07T", 15], ["07VB", 15]),
          formula("Pearl Bronde", ["07NA", 10], ["07P", 10], ["07T", 10]),
          formula("Meteorite", ["07M", 20], ["07P", 10]),
        ],
        Neutral: [
          formula("Milky Way", ["07NCH", 15], ["07N", 15]),
          formula("Smokey Taupe", ["07AG", 24], ["07V", 6]),
          formula("Teddy", ["07NB", 15], ["07P", 15]),
          formula("Harmony", ["07N", 25], ["07V", 5]),
        ],
        Warm: [
          formula("Milk Tea", ["07NW", 18], ["07NB", 12]),
          formula("Honey Drizzle", ["07G", 25], ["07NW", 5]),
        ],
      },
    },
  },
];

export const formulaNamed = (name: string) =>
  hairColors.flatMap(({ levels }) => Object.values(levels).flatMap((byTone) => Object.values(byTone).flat())).find((other) => other.name === name)!;

/** What to weigh out of each shade. The same weight of developer goes with them. */
export function weigh({ parts }: Formula, batch: number) {
  const total = parts.reduce((sum, [, part]) => sum + part, 0);
  return parts.map(([shade, part]) => ({ shade, grams: Math.round((batch * part) / total) }));
}

/** The formula as the app copies it, and as it's saved in a client's notes. */
export const recipeOf = (chosen: Formula, batch: number) => [
  `• ${chosen.name}:`,
  ...(chosen.pretone ? ["Step 1:", `- Pretone with ${chosen.pretone}.`, "Step 2:"] : []),
  ...weigh(chosen, batch).map(({ shade, grams }) => `- ${grams} g [SEQ ${shade}]`),
  `- ${batch} g [Developer]`,
].join("\n");

/** The letters after a shade's level: the color they lean to, and how far. */
const leanings: Record<string, [color: string, percent: number]> = {
  N: ["#7d5a40", 10], NB: ["#8a5a30", 30], NW: ["#b0713a", 32], NCH: ["#6b3a22", 40], NA: ["#767c8c", 42],
  ABN: ["#4f586a", 50], AG: ["#8b8f7f", 45], T: ["#8b92a6", 58], M: ["#6d7660", 50], P: ["#a791b5", 45],
  V: ["#6d4699", 55], VB: ["#4c4c9c", 55], G: ["#d9a02f", 48], GI: ["#d39a35", 44], GG: ["#e2a62e", 60], GB: ["#bd8433", 48], WG: ["#cc8630", 55],
  C: ["#dc5f16", 72], CB: ["#c2571b", 62], CC: ["#ea5414", 82], CR: ["#cf3d18", 68], AA: ["#df8426", 62],
  RB: ["#9a2f1d", 62], RV: ["#a5194c", 62], VRO: ["#b84a72", 58], GRO: ["#dd8160", 60],
};
const kickers: Record<string, string> = {
  "Red Kicker": "#d3121d", "Orange Kicker": "#f26a12", "Yellow Kicker": "#f4c21c", "Violet Kicker": "#6726ad",
};

/** About how a shade looks on hair, for the pictures. */
export function shadeColor(shade: string) {
  if (kickers[shade]) return kickers[shade];
  const level = hairLevels[Number(shade.slice(0, 2)) - 1].color;
  const [color, percent] = leanings[shade.slice(2)];
  return `color-mix(in oklab, ${color} ${percent}%, ${level})`;
}

/** About how a formula turns out: its shades, mixed by weight. */
export function formulaColor({ parts }: Formula) {
  let [mixed, weight] = ["", 0];
  for (const [shade, part] of parts) {
    weight += part;
    mixed = mixed ? `color-mix(in oklab, ${shadeColor(shade)} ${Math.round((part / weight) * 100)}%, ${mixed})` : shadeColor(shade);
  }
  return mixed;
}
