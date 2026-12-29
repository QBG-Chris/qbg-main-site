"use client";

import type { ComponentType } from "react";
import { BellRing, Blend, MessageCircleHeart, Package, Palette, Sun, Users, Wallet, type LucideIcon } from "lucide-react";
import ExpandingCards, { SceneCard } from "@/components/motion/expanding-cards";
import AppointmentTexts from "./appointment-texts";
import BackbarDemo from "./backbar-demo";
import BookingPageDemo from "./booking-page-demo";
import DayDemo from "./day-demo";
import {
  BackbarScene, BookingScene, DayScene, FinanceScene, LevelsScene, RemindersScene, TeamScene, TextsScene,
} from "./demo-scenes";
import FinanceDemo from "./finance-demo";
import LevelCalculator from "./level-calculator";
import ReminderTiming from "./reminder-timing";
import TeamCalendarPreview from "./team-calendar-preview";
import { teamCard } from "./team-card";

type Demo = {
  id: string;
  tab: string;
  icon: LucideIcon;
  title: string;
  text: string;
  tone: string;
  isWide?: boolean;
  Scene: ComponentType;
  Demo: ComponentType;
};

const demos: Demo[] = [
  {
    id: "day", tab: "A day", icon: Sun, isWide: true,
    title: "A Tuesday with BlendIQ", text: "Follow Maya from the first request to the last checkout.",
    tone: "bg-[#1e131c] text-white dark:bg-[#120d11]", Scene: DayScene, Demo: DayDemo,
  },
  {
    id: "texts", tab: "Texts", icon: MessageCircleHeart,
    title: "Texts that sound like you", text: "Write it once. BlendIQ fills in the rest.",
    tone: "bg-[#fbe3ee] text-foreground dark:bg-[#2c1c26]", Scene: TextsScene, Demo: AppointmentTexts,
  },
  {
    id: "levels", tab: "Levels", icon: Blend,
    title: "Mix the level you need", text: "The same math the app uses, down to the gram.",
    tone: "bg-card text-card-foreground", Scene: LevelsScene, Demo: LevelCalculator,
  },
  {
    id: "booking", tab: "Booking page", icon: Palette, isWide: true,
    title: "Your booking page, in your style", text: "One link for your bio. Six looks, your color, your work.",
    tone: "bg-card text-card-foreground", Scene: BookingScene, Demo: BookingPageDemo,
  },
  { ...teamCard, tab: "Solo or salon", icon: Users, isWide: true, Scene: TeamScene, Demo: TeamCalendarPreview },
  {
    id: "reminders", tab: "Reminders", icon: BellRing,
    title: "Reminders on autopilot", text: "You choose how many days ahead.",
    tone: "bg-[#f8e8d0] text-foreground dark:bg-[#2b231a]", Scene: RemindersScene, Demo: ReminderTiming,
  },
  {
    id: "backbar", tab: "Backbar", icon: Package,
    title: "A shelf that keeps count", text: "Always know what to buy next.",
    tone: "bg-[#e2ece3] text-foreground dark:bg-[#1b2620]", Scene: BackbarScene, Demo: BackbarDemo,
  },
  {
    // The dark theme's colors in every theme.
    id: "finance", tab: "Finances", icon: Wallet, isWide: true,
    title: "Know what you really made", text: "Income, expenses and taxes, added up as you work.",
    tone: "dark bg-[#0c2724] text-white", Scene: FinanceScene, Demo: FinanceDemo,
  },
];

const items = demos.map(({ icon: Icon, Demo, ...demo }) => ({
  ...demo, icon: <Icon aria-hidden="true" className="size-4" />, panel: <Demo />,
}));

/** Every demo as a card that opens into the working thing. */
export default function DemoShowcase() {
  return (
    <ExpandingCards group="demo" label="Demos" items={items} openFromHash className="mt-10 lg:mt-12">
      {(card) => (
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
          {demos.map(({ id, title, text, tone, isWide, Scene }) => (
            <div key={id} data-reveal className={isWide ? "lg:col-span-2" : undefined}>
              <SceneCard card={card(id)} title={title} text={text} tone={tone}><Scene /></SceneCard>
            </div>
          ))}
        </div>
      )}
    </ExpandingCards>
  );
}
