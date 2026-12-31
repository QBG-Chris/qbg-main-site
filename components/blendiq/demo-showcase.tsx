"use client";

import type { ComponentType } from "react";
import {
  BellRing, Blend, BookUser, FlaskConical, MessageCircleHeart, Package, Palette, Signature, Sun, Ticket, Users, Wallet, type LucideIcon,
} from "lucide-react";
import ExpandingCards, { SceneCard } from "@/components/motion/expanding-cards";
import AppointmentTexts from "./appointment-texts";
import BackbarDemo from "./backbar-demo";
import BookingPageDemo from "./booking-page-demo";
import ClientVaultDemo from "./client-vault-demo";
import DayDemo from "./day-demo";
import { demoCards, type DemoId } from "./demo-cards";
import FinanceDemo from "./finance-demo";
import FormulaDemo from "./formula-demo";
import LevelCalculator from "./level-calculator";
import PunchCardDemo from "./punch-card-demo";
import ReminderTiming from "./reminder-timing";
import ServiceMapDemo from "./service-map-demo";
import TeamCalendarPreview from "./team-calendar-preview";

/** What each card opens into. */
const demos: Record<DemoId, { tab: string; icon: LucideIcon; isWide?: boolean; Demo: ComponentType }> = {
  day: { tab: "A day", icon: Sun, isWide: true, Demo: DayDemo },
  texts: { tab: "Texts", icon: MessageCircleHeart, Demo: AppointmentTexts },
  levels: { tab: "Levels", icon: Blend, Demo: LevelCalculator },
  booking: { tab: "Booking", icon: Palette, isWide: true, Demo: BookingPageDemo },
  team: { tab: "Team", icon: Users, isWide: true, Demo: TeamCalendarPreview },
  reminders: { tab: "Reminders", icon: BellRing, Demo: ReminderTiming },
  backbar: { tab: "Backbar", icon: Package, Demo: BackbarDemo },
  finance: { tab: "Finances", icon: Wallet, isWide: true, Demo: FinanceDemo },
  maps: { tab: "Maps", icon: Signature, isWide: true, Demo: ServiceMapDemo },
  punches: { tab: "Punch cards", icon: Ticket, Demo: PunchCardDemo },
  formulas: { tab: "Formulas", icon: FlaskConical, Demo: FormulaDemo },
  vault: { tab: "Clients", icon: BookUser, isWide: true, Demo: ClientVaultDemo },
};

const items = demoCards.map(({ id, title, tone }) => {
  const { tab, icon: Icon, Demo } = demos[id];
  return { id, title, tone, tab, icon: <Icon aria-hidden="true" className="size-4" />, panel: <Demo /> };
});

/** Every demo as a card that opens into the working thing. */
export default function DemoShowcase() {
  return (
    <ExpandingCards group="demo" label="Demos" items={items} openFromHash className="mt-10 lg:mt-12">
      {(card) => (
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
          {demoCards.map(({ id, title, text, tone, Scene }) => (
            <div key={id} data-reveal className={demos[id].isWide ? "lg:col-span-2" : undefined}>
              <SceneCard card={card(id)} title={title} text={text} tone={tone}><Scene /></SceneCard>
            </div>
          ))}
        </div>
      )}
    </ExpandingCards>
  );
}
