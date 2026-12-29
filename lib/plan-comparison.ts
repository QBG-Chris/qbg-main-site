/** What a plan has: all of it, none of it, or a word for how much. */
export type PlanValue = boolean | string;

export type ComparisonRow = {
  name: string;
  detail: string;
  /** Free, Plus and Pro, in that order. Keep words short: a phone fits about ten letters. */
  values: readonly [free: PlanValue, plus: PlanValue, pro: PlanValue];
};

const everyPlan = [true, true, true] as const;
const fromPlus = [false, true, true] as const;
const onlyPro = [false, false, true] as const;

/**
 * Every row on /blend-iq/compare-plans. Only list what's already in the app. Which plan has what comes
 * from `AppFeature` in the app's lib/src/services/subscription_service.dart, and the limits come from
 * its 20261228200000_plan_limits.sql and 20261228210000_book_sharing.sql. The short lists are in plan.ts.
 */
export const COMPARISON: readonly { title: string; rows: readonly ComparisonRow[] }[] = [
  {
    title: "Clients and color",
    rows: [
      {
        name: "Clients in your Client Vault",
        detail: "Contact details, birthdays, notes, allergies and patch tests.",
        values: ["Unlimited", "Unlimited", "Unlimited"],
      },
      {
        name: "Client photos",
        detail: "Before, after and library photos. Library videos count too.",
        values: ["100", "10,000", "Unlimited"],
      },
      { name: "Client history and saved formulas", detail: "Every visit, with the mix you used.", values: everyPlan },
      { name: "Level Calculator", detail: "How much of each shade to mix to land on the level you want.", values: everyPlan },
      { name: "Formula Selector", detail: "Pick a color, level and tone to see formulas that match.", values: everyPlan },
      { name: "Follow-up flags", detail: "See who hasn’t been in for a while. You decide how long that is.", values: everyPlan },
    ],
  },
  {
    title: "Appointments and booking",
    rows: [
      { name: "Appointment Book", detail: "With repeat visits, blocked time and no-shows.", values: everyPlan },
      {
        name: "Online Booking",
        detail: "Clients request a time from your link, without an account. You approve each one.",
        values: everyPlan,
      },
      {
        name: "Your own booking page",
        detail: "Your logo, photo, bio, services, hours, color, wording and social links.",
        values: everyPlan,
      },
      {
        name: "Service menu",
        detail: "Photos, your own order, “Most loved” tags and “from” prices on your booking page.",
        values: everyPlan,
      },
      {
        name: "Booking page looks",
        detail: "Complete styles, with their own fonts, shapes and background. Each comes in your own theme and colors.",
        values: ["2", "All 6", "All 6"],
      },
      {
        name: "Portfolio",
        detail: "Before and after photos on your booking page. Clients can book the look they like.",
        values: ["6 photos", "30 photos", "30 photos"],
      },
      { name: "Booking page without our name", detail: "Turn off “Powered by BlendIQ” at the bottom.", values: onlyPro },
      { name: "Waitlist", detail: "Clients can join from your booking page when a day is full.", values: fromPlus },
      {
        name: "Book sharing",
        detail: "Invite people by email, without a team. You choose what each one can see and do.",
        values: [false, "Up to 5", "Unlimited"],
      },
    ],
  },
  {
    title: "Client messages",
    rows: [
      {
        name: "Confirmations and changes",
        detail: "Automatically Email from BlendIQ or let it form a text for you to send yourself. With Pro, BlendIQ texts them itself.",
        values: ["You send", "You send", "Automatic"],
      },
      {
        name: "Waitlist texts",
        detail: "When someone cancels, see who the time suits and text them. With Pro, BlendIQ can do it, one person at a time.",
        values: [false, "You send", "Automatic"],
      },
      { name: "Appointment reminders", detail: "A text that morning, or one to five days ahead.", values: [false, false, "Automatic"] },
      {
        name: "Texts sent by BlendIQ",
        detail: "Confirmations, changes and reminders, for clients who agreed to get them.",
        values: [false, false, "Unlimited"],
      },
      { name: "Your own wording", detail: "Change what your appointment texts say.", values: everyPlan },
    ],
  },
  {
    title: "Money and stock",
    rows: [
      { name: "Finance Tracker", detail: "Income, expenses, profit by service and what to set aside for taxes.", values: everyPlan },
      {
        name: "Card payments",
        detail: "Take cards through your own Stripe or Square account. They charge their usual fees.",
        values: everyPlan,
      },
      { name: "Receipt storage", detail: "Keep a photo of the receipt with each expense.", values: fromPlus },
      { name: "Backbar Butler", detail: "Track color and retail stock, scan barcodes and see what’s running low.", values: fromPlus },
    ],
  },
  {
    title: "Forms and documents",
    rows: [
      { name: "Consultation form and waiver", detail: "Fill them in and sign on your screen, then save them to the client.", values: everyPlan },
      { name: "Service maps", detail: "Draw on a nail, hair or lash map to show how a service was done.", values: everyPlan },
      { name: "Document uploads", detail: "PDFs, Word files and images, up to 25 MB each.", values: fromPlus },
    ],
  },
  {
    title: "Salon teams",
    rows: [
      { name: "Team Calendar", detail: "Everyone’s day side by side. Assistants can book for your stylists.", values: onlyPro },
      {
        name: "Team roles",
        detail: "Manager, stylist or assistant, on commission or renting a booth. A booth renter’s book stays private.",
        values: onlyPro,
      },
      { name: "Team sales", detail: "Owners and managers see totals for each stylist who shares their book.", values: onlyPro },
      { name: "Salon-paid memberships", detail: "Choose Plus or Pro for each person, and whether the salon or they pay for it.", values: onlyPro },
    ],
  },
  {
    title: "Devices and data",
    rows: [
      { name: "Use it anywhere", detail: "iPhone, Android, Windows, Mac and the web, with one account.", values: everyPlan },
      {
        name: "Bring your data",
        detail: "Clients, appointments and sales from Vagaro, Square, GlossGenius and others. Importing stock needs Plus.",
        values: everyPlan,
      },
      { name: "Take your data", detail: "Export clients, appointments, bookings and finances as spreadsheets.", values: everyPlan },
    ],
  },
];

/** Whether every plan has the same, so there's nothing to choose between. */
export const isSame = ({ values: [free, plus, pro] }: ComparisonRow) => free === plus && plus === pro;
