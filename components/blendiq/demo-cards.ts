import type { ComponentType } from "react";
import {
  BackbarScene, BookingScene, ClientVaultScene, DayScene, FinanceScene, FormulaScene, LevelsScene, PunchCardScene, RemindersScene,
  ServiceMapScene, TeamScene, TextsScene,
} from "./demo-scenes";

export type DemoId =
  | "day" | "texts" | "levels" | "booking" | "team" | "reminders" | "backbar" | "finance" | "maps" | "punches" | "formulas" | "vault";

type DemoCard = { id: DemoId; title: string; text: string; tone: string; Scene: ComponentType };

/** Every demo's card, on /blend-iq and, smaller, on the home page. */
export const demoCards: DemoCard[] = [
  {
    id: "day", title: "A Tuesday with BlendIQ", text: "Follow Maya from the first request to the last checkout.",
    tone: "bg-[#1e131c] text-white dark:bg-[#120d11]", Scene: DayScene,
  },
  {
    id: "texts", title: "Texts that sound like you", text: "Write it once. BlendIQ fills in the rest.",
    tone: "bg-[#fbe3ee] text-foreground dark:bg-[#2c1c26]", Scene: TextsScene,
  },
  {
    id: "levels", title: "Mix the level you need", text: "The same math the app uses, down to the gram.",
    tone: "bg-card text-card-foreground", Scene: LevelsScene,
  },
  {
    id: "booking", title: "Your booking page, in your style", text: "One link for your bio. Six looks, your color, your work.",
    tone: "bg-card text-card-foreground", Scene: BookingScene,
  },
  {
    id: "team", title: "Just you, or the whole salon", text: "Run your own day, or find an open time for anyone on the team.",
    tone: "bg-secondary text-foreground dark:bg-card", Scene: TeamScene,
  },
  {
    id: "reminders", title: "Reminders on autopilot", text: "You choose how many days ahead.",
    tone: "bg-[#f8e8d0] text-foreground dark:bg-[#2b231a]", Scene: RemindersScene,
  },
  {
    id: "backbar", title: "A shelf that keeps count", text: "Always know what to buy next.",
    tone: "bg-[#e2ece3] text-foreground dark:bg-[#1b2620]", Scene: BackbarScene,
  },
  {
    // The dark theme's colors in every theme.
    id: "finance", title: "Know what you really made", text: "Income, expenses and taxes, added up as you work.",
    tone: "dark bg-[#0c2724] text-white", Scene: FinanceScene,
  },
  {
    id: "maps", title: "Draw it, sign it, keep it", text: "Maps for nails, hair and lashes, and forms to sign on your screen.",
    tone: "bg-[#e4e2f6] text-foreground dark:bg-[#211f33]", Scene: ServiceMapScene,
  },
  {
    // White takes the place of the site's pink, which is hard to see on this.
    id: "punches", title: "A reason to come back", text: "Every visit is a punch closer.",
    tone: "bg-[#a81c57] text-white [--primary-foreground:#a81c57] [--primary:#fff] dark:bg-[#5c1434]", Scene: PunchCardScene,
  },
  {
    id: "formulas", title: "The formula for that look", text: "Pick a color, level and tone.",
    // `--stage` is the background again, for the gap inside a ring.
    tone: "bg-(--stage) text-foreground [--stage:#f9d9c6] dark:[--stage:#33211a]", Scene: FormulaScene,
  },
  {
    id: "vault", title: "What did we do last time?", text: "It’s all on their card.",
    tone: "bg-[#1d3363] text-white dark:bg-[#15233f]", Scene: ClientVaultScene,
  },
];
