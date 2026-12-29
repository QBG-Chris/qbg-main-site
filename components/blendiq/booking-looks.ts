import { Archivo, Bodoni_Moda, Fraunces, Jost, Marcellus, Nunito } from "next/font/google";

// The booking site's own fonts. Browsers only download them once the demo is open.
const nunito = Nunito({ subsets: ["latin"], variable: "--font-nunito", preload: false });
const jost = Jost({ subsets: ["latin"], variable: "--font-jost", preload: false });
const bodoni = Bodoni_Moda({ subsets: ["latin"], variable: "--font-bodoni", axes: ["opsz"], preload: false });
const marcellus = Marcellus({ subsets: ["latin"], weight: "400", variable: "--font-marcellus", preload: false });
const archivo = Archivo({ subsets: ["latin"], variable: "--font-archivo", axes: ["wdth"], preload: false });
const fraunces = Fraunces({ subsets: ["latin"], variable: "--font-fraunces", axes: ["SOFT", "opsz"], preload: false });

/** Makes the fonts in booking-looks.css available. */
export const lookFonts = [nunito, jost, bodoni, marcellus, archivo, fraunces].map((font) => font.variable).join(" ");

/** The looks in the app and on the booking site, in the app's order. booking-looks.css draws them. */
export const bookingLooks = [
  { id: "classic", name: "Classic" },
  { id: "soft", name: "Soft" },
  { id: "editorial", name: "Editorial" },
  { id: "luxe", name: "Luxe" },
  { id: "bold", name: "Bold" },
  { id: "natural", name: "Natural" },
] as const;
export type BookingLook = (typeof bookingLooks)[number]["id"];

/** Like the link a stylist would choose: “Maya Brooks” is maya-brooks. */
export const linkFromName = (name: string) =>
  name.normalize("NFD").replace(/[\u0300-\u036f’']/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");

/** How long the longest word is, so a look can keep each word on one line. The booking site's looks.ts has the same. */
export const longestWord = (name: string) =>
  Math.max(1, ...name.split(/\s+|(?<=-)/).map((word) => [...word].reduce((sum, c) => sum + (c === c.toLowerCase() ? 1 : 1.4), 0)));

export const initialsOf = (name: string) =>
  name.split(/\s+/).filter(Boolean).slice(0, 2).map((word) => [...word][0].toUpperCase()).join("");
