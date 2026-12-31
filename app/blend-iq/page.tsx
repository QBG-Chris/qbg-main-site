import Image from "next/image";
import Link from "next/link";
import { Check, Plus } from "lucide-react";
import ApplyButton from "@/components/blendiq/apply-button";
import { BillingSwitch, PlanPeriod, PlanPrice, SeatPrice } from "@/components/blendiq/billing-switch";
import DemoShowcase from "@/components/blendiq/demo-showcase";
import { ClientVaultPreview, DashboardPreview } from "@/components/blendiq/hero-screens";
import ImportExport from "@/components/blendiq/import-export";
import LevelBands from "@/components/blendiq/level-bands";
import PaymentProviders from "@/components/blendiq/payment-providers";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { FREE_ACCOUNTS, FREE_FEATURES, monthlyPrice, PLANS, seatPriceOf } from "@/lib/plan";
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

const questions = [
  ["Is BlendIQ out yet?", "It’s in beta, and applications are open. Beta testers use it in their own salon and tell us what to fix."],
  ["What does it run on?", "iPhone, Android, Windows, Mac and the web. You sign in with the same account everywhere."],
  ["Do my clients need an account to book?", "No. They open your link, choose a service and time, and send a request."],
  ["What does Free include?", "Your clients, appointments, online booking, finances and forms, with room for 100 client photos. It’s free for as long as you like."],
  ["Do texts cost extra?", "No. With Pro, BlendIQ sends unlimited appointment texts and reminders. On Free, you email clients from BlendIQ or text them from your own phone."],
  ["What’s the difference between Pro and Teams?", `Pro is for one stylist. Teams is for a salon: it gives you and 1 bookable team member everything in Pro, and opens the Team Calendar and the salon’s own pages. Each bookable team member after that is ${seatPriceOf("month")} a month.`],
  ["Does my front desk need a seat?", `No. A seat is for someone who takes clients. Up to ${FREE_ACCOUNTS} people who don’t, such as front desk and managers, are free.`],
  ["What about booth renters?", `You choose. A booth renter can use one of the salon’s seats, or keep a ${monthlyPrice("pro")} Pro plan of their own and join your team without one. Their clients and sales stay private either way.`],
  ["Can I take my data with me if I leave?", "Yes. Export your clients, appointments, backbar, bookings and finances as spreadsheets from Settings."],
];

function FeatureList({ features, className }: { features: readonly string[]; className?: string }) {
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
            <Badge variant="outline" className="max-sm:order-last sm:ml-1">Beta applications are open</Badge>
            <Button asChild variant="outline" className="ml-auto h-10 rounded-full px-5 font-semibold">
              <a href="#pricing">Pricing</a>
            </Button>
          </div>
          <div className="mt-7 grid items-start gap-x-12 gap-y-7 lg:mt-9 xl:grid-cols-[minmax(0,1fr)_28.5rem]">
            <h1 className="blendiq-title qbg-rise max-w-3xl [--rise-delay:80ms]">
              Everything behind the chair, in one app.
            </h1>
            <div className="qbg-rise max-w-[28.5rem] [--rise-delay:160ms]">
              <p className={leadClass}>
                BlendIQ handles online booking, client formulas, texts, backbar and your numbers. It’s made for independent and
                commission stylists, and the salons they work in. Start free, and go Pro for {monthlyPrice("pro")} a month.
              </p>
              <div className="mt-6 flex flex-wrap gap-3">
                <ApplyButton className="px-5.5" />
                <Button asChild size="lg" variant="outline" className="h-13 rounded-full px-5 font-semibold">
                  <a href="#demos">Try the demos</a>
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

      <section id="demos" aria-labelledby="demos-title" className={cn(sectionClass, "scroll-mt-10")}>
        <div className="qbg-container">
          <div data-reveal className="flex flex-wrap items-end justify-between gap-x-16 gap-y-5">
            <h2 id="demos-title" className="blendiq-heading max-w-2xl">Try BlendIQ right here</h2>
            <p className={cn(leadClass, "max-w-md")}>
              Pick a card and it opens into a working demo. Press anything you like. Nothing is saved or sent.
            </p>
          </div>
          <DemoShowcase />
        </div>
      </section>

      <section aria-labelledby="payments-title" className={cn(sectionClass, "border-t border-border")}>
        <div className="qbg-container grid items-center gap-x-16 gap-y-12 lg:grid-cols-2">
          <div data-reveal>
            <h2 id="payments-title" className="blendiq-heading max-w-md">Bring your own payment provider</h2>
            <div className="mt-6 max-w-xl space-y-4.5 text-lg leading-8 text-pretty">
              <p>
                BlendIQ doesn’t lock you in to one company for card payments. Connect your Stripe account, your Square account,
                or both. Use one you already have, or open a new one.
              </p>
              <p className="text-muted-foreground">
                Your money goes to your own account, and Stripe and Square charge their usual fees. Switch or disconnect whenever you
                like.
              </p>
            </div>
          </div>
          <div data-reveal className="[--reveal-delay:100ms]">
            <PaymentProviders />
          </div>
        </div>
      </section>

      <section aria-labelledby="data-title" className={cn(sectionClass, "border-t border-border bg-card/60")}>
        <div className="qbg-container grid items-center gap-x-16 gap-y-12 lg:grid-cols-2">
          <div data-reveal>
            <h2 id="data-title" className="blendiq-heading">
              <span className="block">Easy to move in.</span> <span className="block">Easy to move out.</span>
            </h2>
            <div className="mt-6 max-w-xl space-y-4.5 text-lg leading-8 text-pretty">
              <p>
                <b>Import</b> clients, appointments, sales history, products, services and expenses from a GlossGenius, Vagaro, Square,
                BackbarPro, Boulevard, Fresha or Booksy export, or from any spreadsheet. You review everything before it’s saved, and
                you can undo it.
              </p>
              <p>
                <b>Export</b> your clients, appointments, backbar, bookings and finances whenever you like. They download as CSV files
                that open in Excel, Numbers or Google Sheets.
              </p>
            </div>
          </div>
          <div data-reveal className="[--reveal-delay:100ms] lg:order-first">
            <ImportExport className="mx-auto max-w-lg" />
          </div>
        </div>
      </section>

      <section id="pricing" aria-labelledby="pricing-title" className={cn(sectionClass, "group/prices scroll-mt-18 border-t border-border")}>
        <div className="qbg-container">
          <h2 data-reveal id="pricing-title" className="blendiq-heading">Start free, and grow into the rest</h2>
          <div data-reveal className="mt-5 flex flex-wrap items-center justify-between gap-x-12 gap-y-5">
            <p className={cn(leadClass, "max-w-xl")}>
              Free and Pro are for one stylist. Teams is for a whole salon. Prices are in US dollars.
            </p>
            <BillingSwitch />
          </div>
          <div className="mt-10 grid grid-cols-1 gap-5 lg:mt-12 lg:grid-cols-3">
            <div data-snow="card" data-reveal className="rounded-3xl border border-border bg-card p-7 text-card-foreground sm:p-10">
              <h3 className="text-xl font-bold">Free</h3>
              <p className="mt-2 text-5xl font-extrabold tracking-[-0.04em]">$0</p>
              <p className="mt-2 text-lg text-muted-foreground">forever</p>
              <FeatureList features={FREE_FEATURES} className="mt-7" />
            </div>
            <div data-snow="card" data-reveal className="rounded-3xl border border-border bg-card p-7 text-card-foreground [--reveal-delay:100ms] sm:p-10">
              <h3 className="text-xl font-bold">BlendIQ {PLANS.pro.name}</h3>
              <p className="mt-2 text-5xl font-extrabold tracking-[-0.04em] tabular-nums"><PlanPrice plan="pro" /></p>
              <p className="mt-2 text-lg text-muted-foreground"><PlanPeriod plan="pro" /></p>
              <FeatureList features={PLANS.pro.features} className="mt-7" />
            </div>
            {/* The dark theme's colors in every theme. */}
            <div data-snow="card" data-reveal className="dark rounded-3xl bg-[#1e131c] p-7 text-white ring-1 ring-white/10 [--reveal-delay:200ms] sm:p-10">
              <h3 className="text-xl font-bold">BlendIQ {PLANS.teams.name}</h3>
              <p className="mt-2 text-5xl font-extrabold tracking-[-0.04em] tabular-nums"><PlanPrice plan="teams" /></p>
              <p className="mt-2 text-lg text-white/75"><PlanPeriod plan="teams" /></p>
              <SeatPrice className="mt-1 block text-white/75" />
              <FeatureList features={PLANS.teams.features} className="mt-7" />
            </div>
          </div>
          <div data-reveal className="mt-8 flex flex-wrap gap-3">
            <ApplyButton />
            <Button asChild size="lg" variant="outline" className="h-13 rounded-full px-5 font-semibold">
              <Link href="/blend-iq/compare-plans">Compare every feature</Link>
            </Button>
          </div>

          <div className="mt-16 grid gap-x-16 gap-y-8 lg:mt-24 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.6fr)]">
            <h2 data-reveal className="blendiq-heading">Before you apply</h2>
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
        <div data-snow="card" data-reveal className="relative mx-auto flex max-w-3xl flex-col items-center gap-5 rounded-3xl bg-background px-6 py-12 text-center sm:px-14 sm:py-16">
          <Image src={blendiqIcon} alt="" className="size-18" />
          <h2 id="apply-title" className="blendiq-heading">Try it behind your own chair</h2>
          <p className={cn(leadClass, "max-w-md")}>Tell us about your salon and we’ll be in touch about beta access.</p>
          <ApplyButton className="mt-2 px-7" />
        </div>
      </section>
    </main>
  );
}
