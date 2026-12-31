import type { StaticImageData } from "next/image";
import blondeAfter from "@/public/blendiq/portfolio/blonde-after.webp";
import blondeBefore from "@/public/blendiq/portfolio/blonde-before.webp";
import copperAfter from "@/public/blendiq/portfolio/copper-after.webp";
import glossAfter from "@/public/blendiq/portfolio/gloss-after.webp";
import glossBefore from "@/public/blendiq/portfolio/gloss-before.webp";
import { colorVisits, type Formula } from "./backbar-stock";

/** The clients in the Client Vault demo, on the morning of the other demos. All of them are made up. */
export const today = "2027-01-12";

export type Visit = { date: string; service: string; price: number; status?: "Scheduled" | "Requested" | "No-show" };
export type Service = { name: string; materials?: Formula; note?: string };
export type Note = { text: string; date: string };
export type Client = {
  name: string;
  phone: string;
  isBirthday?: boolean;
  allergies?: string;
  patchTest?: string;
  photos?: { title: string; before: StaticImageData; after: StaticImageData };
  services: Service[];
  /** Latest first. */
  visits: Visit[];
  notes: Note[];
};

const [dana, amara, priya] = colorVisits.map(({ formula }) => formula);

export const clients: Client[] = [
  {
    name: "Amara Whitfield", phone: "(512) 555-0113", patchTest: "2026-11-24",
    photos: { title: "Balayage and gloss", before: blondeBefore, after: blondeAfter },
    services: [{ name: "Gloss", materials: amara.slice(2) }, { name: "Balayage", materials: amara.slice(0, 2) }],
    visits: [
      { date: today, service: "Balayage, Gloss", price: 200, status: "Scheduled" },
      { date: "2026-11-24", service: "Balayage, Gloss", price: 200 },
      { date: "2026-09-15", service: "Haircut", price: 80 },
    ],
    notes: [
      { text: "Try a warmer gloss this time.", date: "2026-11-24" },
      { text: "Likes a side part and a quiet appointment.", date: "2026-09-15" },
    ],
  },
  {
    name: "Bella Moreno", phone: "(512) 555-0127",
    services: [{ name: "Haircut", note: "45° layers, then point cut the ends. Cut it dry." }],
    visits: [
      { date: today, service: "Haircut", price: 80 },
      { date: "2026-12-01", service: "Haircut", price: 80 },
      { date: "2026-10-20", service: "Haircut", price: 80 },
    ],
    notes: [{ text: "Growing it out for a June wedding. Keep the length.", date: today }],
  },
  {
    name: "Chloe Anders", phone: "(512) 555-0134", allergies: "Latex",
    services: [{ name: "Blowout", note: "Big round brush, and velcro rollers at the crown." }],
    visits: [
      { date: today, service: "Blowout", price: 60, status: "Scheduled" },
      { date: "2027-01-05", service: "Blowout", price: 60 },
      { date: "2026-12-29", service: "Blowout", price: 60 },
    ],
    notes: [{ text: "Use the nitrile gloves.", date: "2026-12-29" }],
  },
  {
    name: "Dana Kowalski", phone: "(512) 555-0142", patchTest: "2026-12-01",
    photos: { title: "Root touch-up", before: glossBefore, after: glossAfter },
    services: [
      { name: "Root touch-up", materials: dana },
      { name: "Haircut", note: "45° elevation. Point cut the ends." },
    ],
    visits: [
      { date: today, service: "Root touch-up", price: 110, status: "Scheduled" },
      { date: "2026-12-01", service: "Root touch-up", price: 110 },
      { date: "2026-10-20", service: "Haircut", price: 80 },
    ],
    notes: [{ text: "Sensitive at the hairline. Start at the back and check at 25 minutes.", date: "2026-12-01" }],
  },
  {
    name: "Imani Okafor", phone: "(512) 555-0158",
    services: [{ name: "Haircut", note: "Shape it curl by curl, on dry hair." }],
    visits: [
      { date: "2027-01-20", service: "Haircut", price: 80, status: "Requested" },
      { date: "2026-09-30", service: "Haircut", price: 80 },
      { date: "2026-07-22", service: "Haircut", price: 80 },
    ],
    notes: [{ text: "Works mornings now, so book after 3:00 PM.", date: "2026-09-30" }],
  },
  {
    name: "Jo Park", phone: "(512) 555-0161", patchTest: "2026-10-16",
    photos: { title: "Color correction", before: copperAfter, after: glossAfter },
    services: [{ name: "Color correction", materials: [["5n", 40], ["6n", 20], ["gloss", 60]] }],
    visits: [
      { date: "2026-11-20", service: "Gloss", price: 75, status: "No-show" },
      { date: "2026-10-23", service: "Color correction", price: 340 },
    ],
    notes: [{ text: "Fridays only. Box dye in the spring, so go slow.", date: "2026-10-23" }],
  },
  {
    name: "Priya Shah", phone: "(512) 555-0176", patchTest: "2026-05-14",
    services: [{ name: "Root touch-up", materials: priya }],
    visits: [
      { date: "2026-12-08", service: "Root touch-up", price: 110 },
      { date: "2026-10-27", service: "Root touch-up", price: 110 },
    ],
    notes: [{ text: "Grays at the temples. Start there and leave it on 5 minutes longer.", date: "2026-10-27" }],
  },
  {
    name: "Uma Nair", phone: "(512) 555-0189", isBirthday: true,
    services: [{ name: "Haircut", note: "Bob to the chin, a little longer in front." }],
    visits: [
      { date: "2026-11-20", service: "Haircut", price: 80 },
      { date: "2026-10-02", service: "Haircut", price: 80 },
    ],
    notes: [{ text: "After 5:00 PM works best.", date: "2026-10-02" }],
  },
];

const daysSince = (date: string) => (Date.parse(today) - Date.parse(date)) / (24 * 60 * 60 * 1000);

export const risks = [
  { name: "Low risk", detail: "Fewer than 31 days ago" },
  { name: "Moderate risk", detail: "31–60 days ago" },
  { name: "High risk", detail: "61+ days ago" },
] as const;
export type Risk = (typeof risks)[number]["name"];

/** How long ago someone was last in, and what that means, by the app's own numbers in `retention_settings.dart`. */
export function lastSeen({ visits }: Client): { days: number; risk: Risk } {
  const days = daysSince(visits.find(({ status }) => !status)!.date);
  return { days, risk: days >= 61 ? "High risk" : days >= 31 ? "Moderate risk" : "Low risk" };
}

/** Older than six months, as in the app's `client_safety.dart`. */
export function isPatchTestOld(tested: string) {
  const limit = new Date(today);
  limit.setUTCMonth(limit.getUTCMonth() - 6);
  return Date.parse(tested) < limit.getTime();
}
