/** What the salon functions of the shared database answer, and small helpers for the pages that show it. */
import { salonToday } from "@/lib/booth-rentals";

export const TEXT_KINDS = [
  { id: "confirmations", label: "Confirmations", detail: "When a visit is booked or an online request is approved." },
  { id: "changes", label: "Changes", detail: "When a visit is moved." },
  { id: "cancellations", label: "Cancellations", detail: "When a visit is canceled or turned down." },
  { id: "reminders", label: "Reminders", detail: "Before a visit, as each client prefers." },
  { id: "waitlist", label: "Waitlist openings", detail: "When a time frees up for someone waiting." },
] as const;

export type TextKind = (typeof TEXT_KINDS)[number]["id"];

/**
 * The texts a salon can word itself, with the switch each goes with and what it says otherwise. The
 * keys and the wording are the app's, from lib/src/features/scheduler/appointment_sms.dart.
 * `reminder` is sent by the database. Waitlist texts can't be reworded.
 */
export const TEXT_TEMPLATES = [
  { id: "booked", kind: "confirmations", label: "Appointment booked", standard: "Hi {{client_first_name}}, {{stylist_first_name}} booked an appointment for you on {{appointment_date}} at {{appointment_time}}. Contact your stylist with any questions." },
  { id: "seriesBooked", kind: "confirmations", label: "Recurring series booked", standard: "Hi {{client_first_name}}, {{stylist_first_name}} booked recurring appointments for you starting {{appointment_date}} at {{appointment_time}}." },
  { id: "rescheduled", kind: "changes", label: "Appointment rescheduled", standard: "Hi {{client_first_name}}, your appointment has been rescheduled to {{appointment_date}} at {{appointment_time}}." },
  { id: "cancelled", kind: "cancellations", label: "Appointment canceled", standard: "Hi {{client_first_name}}, your appointment on {{appointment_date}} at {{appointment_time}} has been canceled. Please contact your stylist to rebook." },
  { id: "seriesCancelled", kind: "cancellations", label: "Recurring series canceled", standard: "Hi {{client_first_name}}, your recurring appointments from {{appointment_date}} at {{appointment_time}} onward have been canceled. Please contact your stylist to rebook." },
  { id: "bookingConfirmed", kind: "confirmations", label: "Booking approved", standard: "Hi {{client_name}}, your online booking request has been confirmed! See you on {{appointment_date}} at {{appointment_time}}." },
  { id: "bookingRescheduled", kind: "changes", label: "Booking rescheduled", standard: "Hi {{client_first_name}}, your online booking request has been rescheduled to {{appointment_date}} at {{appointment_time}}." },
  { id: "bookingDenied", kind: "cancellations", label: "Booking denied", standard: "Hi {{client_first_name}}, your booking request for {{appointment_date}} at {{appointment_time}} could not be accepted. Please contact your stylist to rebook." },
  { id: "reminder", kind: "reminders", label: "Reminder", standard: "Reminder: You have an upcoming appointment with {{stylist_first_name}} on {{appointment_date}} at {{appointment_time}}" },
] as const satisfies readonly { id: string; kind: TextKind; label: string; standard: string }[];
export const TEXT_VARIABLES = {
  client_first_name: "Client first name",
  client_name: "Client full name",
  stylist_first_name: "Stylist first name",
  appointment_date: "Appointment date",
  appointment_time: "Appointment time",
} as const;
export type TextVariable = keyof typeof TEXT_VARIABLES;
const PLACEHOLDER = /\{\{\s*([a-z_]+)\s*\}\}|\{\{|\}\}/g;

/** A text in the order it's read: its words, and the variables between them. */
export function templateParts(template: string) {
  const parts: (string | { variable: TextVariable })[] = [];
  let start = 0;
  for (const match of template.matchAll(PLACEHOLDER)) {
    if (!match[1] || !Object.hasOwn(TEXT_VARIABLES, match[1])) continue;
    if (match.index > start) parts.push(template.slice(start, match.index));
    parts.push({ variable: match[1] as TextVariable });
    start = match.index + match[0].length;
  }
  if (start < template.length) parts.push(template.slice(start));
  return parts;
}

const fillIn = (template: string, values: Record<TextVariable, string>) =>
  templateParts(template).map((part) => (typeof part === "string" ? part : values[part.variable])).join("").trim();

/** What a client could get, to show while a text is being written. */
export const sampleText = (template: string) => fillIn(template, {
  client_first_name: "Maya", client_name: "Maya Rivera", stylist_first_name: "Jordan",
  appointment_date: "Tuesday, Nov. 10th", appointment_time: "2:30 PM",
});

// The longest a value usually is, to measure a text the way most clients will get it.
const LONGEST: Record<TextVariable, string> = {
  client_first_name: "Alexandria", client_name: "Alexandria Montgomery", stylist_first_name: "Alexandria",
  appointment_date: "Wednesday, Sept. 23rd", appointment_time: "12:45 PM",
};
export const TEXT_LIMIT = 160;

/** How long a text can get once it's filled in. */
export function textLength(template: string) {
  const filled = fillIn(template, LONGEST);
  // Phones count these twice, and anything outside plain text cuts the whole message to 70 characters.
  return filled.length + (filled.match(/[\^{}\\[\]~|€]/g)?.length ?? 0);
}

/** Why a text can't be used, or null. It has to fit in one text, as each one is paid for. */
export function templateProblem(template: string) {
  if (!template.trim()) return "Enter a message, or use the default.";
  for (const [, key] of template.matchAll(PLACEHOLDER)) {
    if (!key) return "Complete the variable or remove its braces.";
    if (!Object.hasOwn(TEXT_VARIABLES, key)) return `Unknown variable: ${key}.`;
  }
  const length = textLength(template);
  return length > TEXT_LIMIT ? `This can reach ${length} characters. Keep it to ${TEXT_LIMIT}, so it sends as one text.` : null;
}

/** Curly quotes and long dashes would cut a text to 70 characters, and people paste them in without knowing. */
export const plainText = (text: string) =>
  text.replace(/[‘’]/g, "'").replace(/[“”]/g, '"').replace(/[–—]/g, "-").replace(/…/g, "...").replace(/\u00a0/g, " ");

export type SalonHours = { day: number; opens: string; closes: string };
export type SalonDetails = {
  name: string | null;
  phone?: string | null;
  email?: string | null;
  website?: string | null;
  address?: string | null;
  city?: string | null;
  region?: string | null;
  postal_code?: string | null;
  time_zone?: string | null;
  logo_path?: string | null;
  brand_color?: string | null;
  min_notice_hours?: number | null;
  max_days_ahead?: number | null;
  cancellation_hours?: number | null;
  policy_text?: string | null;
  sends_texts?: boolean;
  /** Only the ones that are off, as `false`. */
  text_kinds?: Record<string, boolean>;
  text_templates?: Record<string, string>;
  hours: SalonHours[];
  /** How many services are on the menu. */
  services: number;
};

/** What's left to set up, with the part of the settings that has it. */
export function setupLeft(details: SalonDetails) {
  return [
    { part: "business", label: "business information", done: details.phone || details.email },
    { part: "location", label: "location", done: details.address || details.city },
    { part: "branding", label: "branding", done: details.logo_path || details.brand_color },
    { part: "hours", label: "business hours", done: details.hours.length },
    {
      part: "policies", label: "booking policies",
      done: (details.min_notice_hours ?? details.max_days_ahead ?? details.cancellation_hours ?? details.policy_text) != null,
    },
    { part: "services", label: "services", done: details.services },
  ].filter(({ done }) => !done);
}

export type SalonService = {
  service_id: string;
  name: string;
  category: string | null;
  description: string | null;
  price: number;
  price_is_from: boolean;
  minutes: number;
  is_active: boolean;
  for_everyone: boolean;
  people: string[];
};
export type SalonMenu = { services: SalonService[]; stylists: { user_id: string; name: string }[] };

export type SalonClient = {
  client_id: string; name: string; phone: string | null; email: string | null; stylist: string;
  /** From someone who doesn't work here any more. */
  is_kept: boolean;
  visits?: { starts: string; services: string | null; price: number | null; status: string }[];
};

export type StockItem = {
  item_id: string; kind: "backbar" | "retail"; name: string; brand: string | null; size: string | null;
  quantity: number; low_at: number | null; price_cents: number | null;
  /** Only told to the people who run the salon. */
  cost_cents: number | null;
  last_change: { by: string | null; change: number; at: string } | null;
};

export type PersonSales = { user_id: string; name: string; visits: number; services: number; retail: number; has_left: boolean };
export type Dashboard = {
  people: PersonSales[]; visits: number; services: number; retail: number; visits_before: number; sales_before: number;
  booked: number; canceled: number; no_shows: number; today: number; next_week: number; requests: number;
};

export type Commission = {
  user_id: string; member_id: string | null; name: string; services: number; retail: number;
  service_share: number; retail_share: number;
  /** Sales on days without a rate, which aren't in the shares. */
  unrated: number;
  rate: { service_percent: number; retail_percent: number; starts_on: string } | null;
};

/** `two_weeks` only comes from contracts, as rent kept by hand is weekly or monthly. */
export type RentAccount = {
  user_id: string; member_id: string | null; name: string;
  /** Whether it comes from a contract on this site, so it's changed and paid there. */
  from_contract?: boolean;
  has_left?: boolean;
  terms: { amount_cents: number; every: "week" | "two_weeks" | "month"; starts_on: string } | null;
  charges: { due_on: string; amount_cents: number; paid_on: string | null; method: string | null }[];
};
export const RENT_METHODS = ["Cash", "Check", "Card", "Payment app", "Transfer"] as const;

export type CalendarPerson = {
  user_id: string; name: string; is_open: boolean;
  hours: { day: number; opens: string; closes: string }[];
  entries: {
    kind: string; starts: string; ends: string;
    client?: string | null; services?: string | null; price?: number | null; status?: string | null;
  }[];
};

/** Monday is 0, as in the database. Shown from Sunday, like the app's calendar. */
export const WEEKDAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"] as const;
export const WEEKDAY_ORDER = [6, 0, 1, 2, 3, 4, 5] as const;

/** A day some days after `date`, both as YYYY-MM-DD. */
export function addDays(date: string, days: number) {
  const day = new Date(`${date}T00:00:00Z`);
  day.setUTCDate(day.getUTCDate() + days);
  return day.toISOString().slice(0, 10);
}

/** The month in an address, such as 2027-03, or this one when there is none or it hasn't started. */
export function monthFrom(value: unknown) {
  const now = salonToday().slice(0, 7);
  return typeof value === "string" && /^20\d{2}-(0[1-9]|1[0-2])$/.test(value) && value < now ? value : now;
}
export function monthDays(month: string) {
  const [year, number] = month.split("-").map(Number);
  const day = (date: Date) => date.toISOString().slice(0, 10);
  return {
    first: `${month}-01`, last: day(new Date(Date.UTC(year, number, 0))),
    previous: day(new Date(Date.UTC(year, number - 2, 1))).slice(0, 7),
    next: month < salonToday().slice(0, 7) ? day(new Date(Date.UTC(year, number, 1))).slice(0, 7) : undefined,
    label: new Date(Date.UTC(year, number - 1, 1)).toLocaleDateString("en-US", { month: "long", year: "numeric", timeZone: "UTC" }),
  };
}

/** "2:30 PM" for the wall clock time in "2027-03-09T14:30:00" or "14:30:00". */
export function clockTime(value: string) {
  const [hours, minutes] = value.split("T").at(-1)!.split(":").map(Number);
  return `${hours % 12 || 12}:${String(minutes).padStart(2, "0")} ${hours < 12 ? "AM" : "PM"}`;
}

/** "1 hr 30 min" */
export function lengthOf(minutes: number) {
  const [hours, rest] = [Math.floor(minutes / 60), minutes % 60];
  return [hours > 0 && `${hours} hr`, (rest > 0 || hours === 0) && `${rest} min`].filter(Boolean).join(" ");
}

export const TIME_ZONES = [
  "America/New_York", "America/Detroit", "America/Indiana/Indianapolis", "America/Indiana/Tell_City", "America/Chicago",
  "America/Denver", "America/Phoenix", "America/Los_Angeles", "America/Anchorage", "Pacific/Honolulu", "America/Puerto_Rico",
] as const;
