import Image from "next/image";
import Link from "next/link";
import { ArrowRight, Check, Plus } from "lucide-react";
import AppointmentTexts from "@/components/blendiq/appointment-texts";
import BookingPageDemo from "@/components/blendiq/booking-page-demo";
import DayDemo from "@/components/blendiq/day-demo";
import { ClientVaultPreview, DashboardPreview } from "@/components/blendiq/hero-screens";
import LevelBands from "@/components/blendiq/level-bands";
import LevelCalculator from "@/components/blendiq/level-calculator";
import TeamCalendarPreview from "@/components/blendiq/team-calendar-preview";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { PRO_MONTHLY_PRICE } from "@/lib/plan";
import { createPageMetadata } from "@/lib/seo";
import { cn } from "@/lib/utils";
import blendiqIcon from "@/public/email/auth/blendiq-icon.png";

export const metadata = createPageMetadata({
  title: "BlendIQ Salon Business Software",
  description:
    "Simplify booking, client notes, formulas, finances, inventory, and reminders with salon software designed for independent beauty professionals.",
  path: "/blend-iq",
});

const sectionClass = "py-16 sm:py-20 lg:py-28";
const leadClass = "text-lg leading-8 text-pretty text-muted-foreground";

const proFeatures = [
  "Appointment book and waitlist",
  "Online booking page",
  "Client vault",
  "Unlimited texts",
  "Unlimited storage",
  "Backbar Butler",
  "Finance tracker",
  "Consultation forms and service maps",
  "Team calendar",
];
const freeFeatures = ["Level calculator", "Formula selector"];

const questions = [
  ["Is BlendIQ out yet?", "It’s in beta, and applications are open. Beta testers use it in their own salon and tell us what to fix."],
  ["What does it run on?", "iPhone, Android, Windows, Mac and the web. You sign in with the same account everywhere."],
  ["Do my clients need an account to book?", "No. They open your link, choose a service and time, and send a request."],
  ["Do texts cost extra?", "No. Appointment texts and reminders are unlimited with Pro."],
  ["Can I take my data with me if I leave?", "Yes. Export your clients, appointments, backbar, bookings and finances as spreadsheets from Settings."],
];

function ApplyButton({ className }: { className?: string }) {
  return (
    <Button asChild size="lg" className={cn("h-13 rounded-full font-bold", className)}>
      <Link href="/blend-iq/get-beta-access">
        Apply for beta access
        <ArrowRight />
      </Link>
    </Button>
  );
}

function FeatureList({ features, className }: { features: string[]; className?: string }) {
  return (
    <ul className={cn("space-y-3 font-medium", className)}>
      {features.map((feature) => (
        <li key={feature} className="flex items-start gap-3">
          <Check aria-hidden="true" className="mt-0.75 size-4.5 shrink-0 text-primary" />
          {feature}
        </li>
      ))}
    </ul>
  );
}

export default function BlendIqPage() {
  return (
    <main>
      <section className="overflow-hidden">
        <div className="qbg-container pt-10 pb-10 sm:pt-14 lg:pt-16 lg:pb-14">
          <div className="qbg-rise flex flex-wrap items-center gap-3">
            <Image src={blendiqIcon} alt="" className="size-11" loading="eager" />
            <p className="text-2xl font-extrabold tracking-tight">BlendIQ</p>
            <Badge variant="outline" className="ml-1">Beta applications are open</Badge>
          </div>
          <div className="mt-7 grid items-end gap-x-12 gap-y-7 lg:mt-9 xl:grid-cols-[minmax(0,1fr)_28.5rem]">
            <h1 className="qbg-rise max-w-3xl text-[min(2.75rem,10.6vw)] leading-none font-extrabold tracking-[-0.045em] text-balance [--rise-delay:80ms] sm:text-6xl lg:text-7xl xl:text-[5.25rem]">
              Everything behind the chair, in one app.
            </h1>
            <div className="qbg-rise max-w-[28.5rem] [--rise-delay:160ms]">
              <p className={leadClass}>
                BlendIQ handles online booking, client formulas, texts, backbar and your numbers. It’s made for independent and
                commission stylists, and all of it is {PRO_MONTHLY_PRICE} a month.
              </p>
              <div className="mt-6 flex flex-wrap gap-3">
                <ApplyButton className="px-5.5" />
                <Button asChild size="lg" variant="outline" className="h-13 rounded-full px-5 font-semibold">
                  <a href="#features">See a day in BlendIQ</a>
                </Button>
              </div>
            </div>
          </div>
        </div>

        <div className="relative overflow-hidden pt-10 pb-18 md:pt-14 lg:pb-20">
          <LevelBands numbered />
          <div className="qbg-container qbg-rise relative flex justify-center gap-7 [--rise-delay:420ms]">
            <DashboardPreview className="flex-1 max-lg:hidden" />
            <ClientVaultPreview className="lg:max-xl:hidden" />
          </div>
        </div>
      </section>

      {/* This section stays dark in every theme. */}
      <section id="features" aria-labelledby="features-title" className={cn(sectionClass, "scroll-mt-18 bg-[#1e131c] text-white dark:bg-[#120d11]")}>
        <div className="qbg-container">
          <div data-reveal className="mb-10 lg:mb-14">
            <h2 id="features-title" className="blendiq-heading">A Tuesday with BlendIQ</h2>
            <p className="mt-5 max-w-xl text-lg leading-8 text-pretty text-white/75">
              Follow Maya from the first booking request to the last checkout. Pick a time to see what’s on the screen.
            </p>
          </div>
          <div data-reveal className="[--reveal-delay:100ms]"><DayDemo /></div>
        </div>
      </section>

      <section id="level-calculator" aria-labelledby="level-calculator-title" className={cn(sectionClass, "scroll-mt-18")}>
        <div className="qbg-container"><LevelCalculator /></div>
      </section>

      <AppointmentTexts />

      <section aria-labelledby="booking-page-title" className={sectionClass}>
        <div className="qbg-container"><BookingPageDemo /></div>
      </section>

      <section aria-labelledby="team-title" className={cn(sectionClass, "border-t border-border bg-card/60")}>
        <div className="qbg-container">
          <div data-reveal className="flex flex-wrap items-end justify-between gap-x-16 gap-y-5">
            <h2 id="team-title" className="blendiq-heading max-w-xl">Room for the whole salon</h2>
            <p className={cn(leadClass, "max-w-lg")}>
              The front desk can book for your stylists from one calendar. Owners and managers see sales. Booth renters keep their
              book private, and the team only sees when they’re busy.
            </p>
          </div>
          <div data-reveal className="mt-10 [--reveal-delay:100ms] lg:mt-12"><TeamCalendarPreview /></div>

          <div data-reveal className="mt-16 grid gap-x-16 gap-y-6 border-t border-border pt-12 lg:mt-24 lg:grid-cols-2 lg:pt-16">
            <h2 className="max-w-md text-3xl leading-[1.1] font-extrabold tracking-[-0.03em] text-balance sm:text-4xl lg:text-5xl">
              Bring your clients with you
            </h2>
            <div className="space-y-4.5 text-lg leading-8 text-pretty">
              <p>
                Import clients, appointments, sales history, products, services and expenses from a GlossGenius, Vagaro, Square,
                BackbarPro, Boulevard, Fresha or Booksy export, or from any spreadsheet.
              </p>
              <p className="text-muted-foreground">
                You check the columns and review everything before it’s saved. If it doesn’t look right, undo it.
              </p>
            </div>
          </div>
        </div>
      </section>

      <section id="pricing" aria-labelledby="pricing-title" className={cn(sectionClass, "scroll-mt-18 border-t border-border")}>
        <div className="qbg-container">
          <h2 data-reveal id="pricing-title" className="blendiq-heading">One plan with everything in it</h2>
          <div className="mt-10 grid grid-cols-1 gap-5 lg:mt-12 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
            {/* The dark theme's colors in every theme. */}
            <div data-snow="card" data-reveal className="dark grid gap-x-14 gap-y-9 rounded-[2rem] bg-[#1e131c] p-7 text-white ring-1 ring-white/10 sm:p-10 md:grid-cols-2 lg:p-12">
              <div>
                <h3 className="text-xl font-bold">BlendIQ Pro</h3>
                <p className="mt-2 text-6xl font-extrabold tracking-[-0.05em] tabular-nums xl:text-7xl">{PRO_MONTHLY_PRICE}</p>
                <p className="mt-2 text-lg text-white/75">a month</p>
                <ApplyButton className="mt-8" />
              </div>
              <FeatureList features={proFeatures} />
            </div>
            <div data-snow="card" data-reveal className="rounded-[2rem] border border-border bg-card p-7 text-card-foreground [--reveal-delay:100ms] sm:p-10">
              <h3 className="text-xl font-bold">Free</h3>
              <p className="mt-2 text-5xl font-extrabold tracking-[-0.04em]">$0</p>
              <p className="mt-2 text-lg text-muted-foreground">forever</p>
              <FeatureList features={freeFeatures} className="mt-7" />
            </div>
          </div>

          <div className="mt-16 grid gap-x-16 gap-y-8 lg:mt-24 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.6fr)]">
            <h2 data-reveal className="text-3xl leading-[1.1] font-extrabold tracking-[-0.03em] sm:text-4xl lg:text-5xl">Before you apply</h2>
            <div data-reveal className="divide-y divide-border border-y border-border [--reveal-delay:100ms]">
              {questions.map(([question, answer], index) => (
                <details key={question} open={index === 0} className="group">
                  <summary className="flex cursor-pointer list-none items-center justify-between gap-5 rounded-lg py-5.5 text-lg font-bold outline-none focus-visible:ring-2 focus-visible:ring-ring [&::-webkit-details-marker]:hidden">
                    {question}
                    <Plus aria-hidden="true" className="size-5.5 shrink-0 text-primary transition-transform group-open:rotate-45" />
                  </summary>
                  <p className="pr-10 pb-6 text-lg leading-8 text-muted-foreground">{answer}</p>
                </details>
              ))}
            </div>
          </div>
        </div>
      </section>

      <section aria-labelledby="apply-title" className="relative overflow-hidden px-5 py-16 sm:py-20 lg:py-24">
        <LevelBands />
        <div data-snow="card" data-reveal className="relative mx-auto flex max-w-3xl flex-col items-center gap-5 rounded-[2rem] bg-background px-6 py-12 text-center sm:px-14 sm:py-16">
          <Image src={blendiqIcon} alt="" className="size-18" />
          <h2 id="apply-title" className="blendiq-heading">Try it behind your own chair</h2>
          <p className={cn(leadClass, "max-w-md")}>Tell us about your salon and we’ll be in touch about beta access.</p>
          <ApplyButton className="mt-2 px-7" />
        </div>
      </section>
    </main>
  );
}
