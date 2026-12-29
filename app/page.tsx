import Image from "next/image";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import FocusAreaCards from "@/components/marketing/focus-area-cards";
import BookAClassSelector from "@/components/home/BookAClass";
import DemoGrid from "@/components/home/demo-grid";
import VideoBanner from "@/components/home/VideoHeader";
import CyclingWord from "@/components/motion/cycling-word";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { monthlyPrice } from "@/lib/plan";
import { createPageMetadata } from "@/lib/seo";
import blendiqIcon from "@/public/email/auth/blendiq-icon.png";

export const metadata = createPageMetadata({
  title: "Beauty Education & Salon Tools",
  description:
    "Practical beauty education, professional development, and salon technology for beauty professionals, educators, schools, and apprentices.",
  path: "/",
});

/** What BlendIQ is without. The first one is what search engines and screen readers get. */
const WITHOUT = ["clutter.", "headache.", "high price tag.", "add-ons.", "guess work."];

export default function Home() {
  return (
    <main>
      <section className="relative isolate overflow-hidden">
        <div aria-hidden="true" className="qbg-glow pointer-events-none absolute inset-0 -z-10" />
        <div aria-hidden="true" className="qbg-dots pointer-events-none absolute inset-0 -z-10 opacity-60" />
        <div className="qbg-container grid items-center gap-10 py-12 sm:py-16 lg:grid-cols-[1.1fr_1fr] lg:gap-14 lg:py-20">
          <div className="max-w-4xl">
            <p className="qbg-rise inline-flex items-center gap-2 rounded-full border border-border bg-card/70 px-3 py-1 text-xs font-semibold text-muted-foreground shadow-xs backdrop-blur">
              <span className="size-1.5 rounded-full bg-primary" aria-hidden="true" />
              Education in motion
            </p>
            <h1 className="qbg-title qbg-rise mt-6 [--rise-delay:80ms]">
              Beauty education and software that move{" "}
              <span className="qbg-pink-gradient-text">with you.</span>
            </h1>
            <p className="qbg-rise mt-6 max-w-2xl text-pretty text-lg leading-8 text-muted-foreground [--rise-delay:160ms] sm:text-xl">
              Learn from licensed instructors, build a class for your team, or explore BlendIQ for your salon.
            </p>
            <div className="qbg-rise mt-8 flex flex-wrap items-center gap-3 [--rise-delay:240ms] [&_a]:max-sm:w-full lg:max-xl:[&_a]:px-4 lg:max-xl:[&_a]:text-sm">
              <Button asChild size="lg" className="rounded-full shadow-lg shadow-primary/25">
                <a href="#book-a-class">
                  Book a class
                  <ArrowRight />
                </a>
              </Button>
              <Button asChild size="lg" variant="outline" className="rounded-full">
                <Link href="/blend-iq">Explore BlendIQ</Link>
              </Button>
              <Button asChild size="lg" variant="outline" className="rounded-full">
                <Link href="/salon">See our salon</Link>
              </Button>
            </div>
            <div className="qbg-rise mt-9 grid max-w-xl grid-cols-3 gap-5 border-t border-border pt-6 [--rise-delay:320ms]">
              <div>
                <p className="text-2xl font-bold text-primary">15+</p>
                <p className="mt-1 text-xs text-muted-foreground">Years of experience</p>
              </div>
              <div>
                <p className="text-2xl font-bold text-primary">4</p>
                <p className="mt-1 text-xs text-muted-foreground">Focus areas</p>
              </div>
              <div>
                <p className="text-2xl font-bold text-primary">2</p>
                <p className="mt-1 text-xs text-muted-foreground">Class formats</p>
              </div>
            </div>
          </div>
          <VideoBanner />
        </div>
      </section>

      <section id="who-we-are" className="qbg-section scroll-mt-24 border-t border-border">
        <div className="qbg-container grid gap-12 lg:grid-cols-[.7fr_1.3fr]">
          <div data-reveal>
            <p className="qbg-eyebrow">Who we are</p>
            <h2 className="qbg-heading mt-4">
              We do the studying. You keep your passion.
            </h2>
          </div>
          <div
            data-reveal
            className="space-y-5 text-lg leading-8 text-muted-foreground [--reveal-delay:120ms]"
          >
            <p>
              Quantum Beauty Group is a team of licensed instructors who believe education should be accessible, affordable, and evolve as
              quickly as the beauty industry does.
            </p>
            <p>
              We turn research, experience, and real salon challenges into learning that fits your life—in
              person, virtually, and through BlendIQ.
            </p>
            <Button asChild variant="outline" className="mt-3 rounded-full text-foreground">
              <Link href="/about">
                Meet the team
                <ArrowRight />
              </Link>
            </Button>
          </div>
        </div>
      </section>

      <section id="focus-points" className="qbg-section scroll-mt-24 border-y border-border bg-card/55">
        <div className="qbg-container">
          <div data-reveal className="mx-auto max-w-2xl text-center">
            <p className="qbg-eyebrow">What we teach</p>
            <h2 className="qbg-heading mt-4">
              Grow the craft and the career.
            </h2>
            <p className="mt-5 text-lg text-muted-foreground">
              Choose a focus area and shape a class around the skills your team needs next.
            </p>
          </div>
          <FocusAreaCards />
        </div>
      </section>

      <section id="blend-iq" className="qbg-section relative isolate scroll-mt-24 overflow-hidden">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute right-[-10%] top-1/2 -z-10 size-[42rem] -translate-y-1/2 rounded-full bg-primary/10 blur-3xl"
        />
        <div className="qbg-container mx-auto grid items-center gap-4 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)] lg:gap-12">
          <div data-reveal>
            <div className="flex flex-wrap items-center gap-3">
              <Image src={blendiqIcon} alt="" className="size-11" />
              <p className="text-2xl font-extrabold tracking-tight">BlendIQ</p>
              <Badge variant="outline" className="ml-1">In beta</Badge>
            </div>
            <h2 className="qbg-heading mt-6">
              Salon software without the <CyclingWord words={WITHOUT} className="text-primary" />
            </h2>
            <p className="mt-5 text-lg leading-8 text-pretty text-muted-foreground">
              Take bookings, send reminders, keep every client’s formulas and see what you really earn.
            </p>
            <p className="mt-4 text-lg leading-8 text-pretty text-muted-foreground">
              <strong className="font-semibold text-foreground">Start free, and stay free as long as you like.</strong>{" "}
              When you want more, plans begin at {monthlyPrice("plus")} a month, and Pro brings in your whole team.{" "}
              <Link href="/blend-iq/compare-plans" className="font-semibold text-primary underline underline-offset-4">
                Compare plans
              </Link>
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Button asChild className="rounded-full">
                <Link href="/blend-iq">
                  See what’s inside <ArrowRight />
                </Link>
              </Button>
              <Button asChild variant="outline" className="rounded-full">
                <Link href="/blend-iq/get-beta-access">Apply for beta access</Link>
              </Button>
            </div>
          </div>
          <div className="max-lg:mt-6"><DemoGrid /></div>
        </div>
      </section>

      <section id="book-a-class" className="qbg-section scroll-mt-24 border-t border-border bg-card/60">
        <div className="qbg-container">
          <div data-reveal className="mx-auto max-w-2xl text-center">
            <p className="qbg-eyebrow">Let’s learn together</p>
            <h2 className="qbg-heading mt-4">Book a class</h2>
            <p className="mt-5 text-lg text-muted-foreground">
              Tell us what your team needs. We’ll help shape the right virtual or in-person experience.
            </p>
            <Button asChild variant="link" className="mt-2">
              <Link href="/class-pricing-guide">
                View pricing overview <ArrowRight />
              </Link>
            </Button>
          </div>
          <div data-reveal className="[--reveal-delay:100ms]">
            <BookAClassSelector />
          </div>
        </div>
      </section>
    </main>
  );
}
