import type { ReactNode } from "react";
import Link from "next/link";
import { Card, CardContent } from "@/components/ui/card";
import { GRACE_DAYS } from "@/lib/plan";
import { createPageMetadata } from "@/lib/seo";

export const metadata = createPageMetadata({
  title: "Terms of Service",
  description:
    "The terms for using Quantum Beauty Group’s website, classes and BlendIQ, including how plans renew, how to cancel, and who owns your data.",
  path: "/terms-of-service",
});

const linkClass = "text-primary underline underline-offset-4";
const email = <a className={linkClass} href="mailto:support@quantumbeautygroup.com">support@quantumbeautygroup.com</a>;
const privacy = <Link className={linkClass} href="/privacy-policy">Privacy Policy</Link>;

/** What's said about plans here is what billing does (lib/plan.ts, lib/self-service-billing.ts and lib/personal-plan.ts). */
const sections: { title: string; content: ReactNode }[] = [
  { title: "Your account", content: (
    <>
      <p>
        You need to be at least 18 to have an account. The same account works on this website and in BlendIQ. Give us
        accurate details, keep your password to yourself, and tell us if you think someone else has used your account.
      </p>
      <p>If you use an account for a salon, school or other business, you confirm that you may agree to these terms for it.</p>
    </>
  ) },
  { title: "BlendIQ plans and payment", content: (
    <>
      <p>
        BlendIQ has a Free plan and paid plans. What each one includes and costs is on{" "}
        <Link className={linkClass} href="/blend-iq/compare-plans">Compare plans</Link>. Prices are in US dollars.
      </p>
      <ul>
        <li>
          <strong>Renewal.</strong> A paid plan renews by itself every month or every year, whichever you chose, and we charge
          your payment method each time until you cancel.
        </li>
        <li>
          <strong>Canceling.</strong> You can cancel at any time under Billing in your account. You keep the plan until the
          end of the period you’ve paid for, and then it doesn’t renew.
        </li>
        <li>
          <strong>Refunds.</strong> We don’t refund the rest of a period when you cancel, unless the law says we have to. If a
          salon’s Teams plan starts to cover you while you pay for Pro yourself, your own plan ends and we refund the time
          you haven’t used.
        </li>
        <li>
          <strong>Failed payments.</strong> If we can’t charge you, your plan stays on for {GRACE_DAYS} days while we try
          again. After that you’re on Free until it’s paid.
        </li>
        <li>
          <strong>Teams.</strong> The salon pays for its bookable team members. We show what someone adds to the bill before
          you invite them. If the team has grown since the last bill when you cancel, a final bill covers that.
        </li>
        <li>
          <strong>Price changes.</strong> If the price of your plan changes, we’ll tell you before you’re charged the new one,
          so you can cancel first.
        </li>
      </ul>
      <p>When a paid plan ends, what you’ve saved stays and you can still open it. You can’t add more than Free has room for.</p>
    </>
  ) },
  { title: "Beta access", content: (
    <p>
      BlendIQ is in beta. Features can change, stop working or be removed while we test them, so keep a copy of anything you
      can’t afford to lose. If we give you a plan at no cost, we may end it, and we’ll tell you before we do.
    </p>
  ) },
  { title: "Your clients and your data", content: (
    <>
      <p>
        What you put in BlendIQ stays yours. You let us store it, process it and show it to the people you share it with, so
        that BlendIQ can work. You can export your clients, appointments, backbar, bookings and finances from Settings.
      </p>
      <p>
        You’re responsible for having the right to add your clients’ details and photos, and for getting their agreement
        before BlendIQ texts them. Our {privacy} explains what we collect and who can see it.
      </p>
    </>
  ) },
  { title: "Your professional judgment", content: (
    <p>
      The Level Calculator, Formula Selector, service maps and forms are there to help. They don’t replace your training, the
      manufacturer’s instructions, or a patch or strand test, and the forms aren’t legal advice. You’re responsible for the
      services you provide and for following the rules where you work.
    </p>
  ) },
  { title: "Booking and paying a stylist", content: (
    <>
      <p>
        When you book with a stylist or salon that uses BlendIQ, they provide the service, not us. Ask them about
        appointments, prices, cancellations and refunds.
      </p>
      <p>
        Card payments between a stylist and a client go through the stylist’s or salon’s own Stripe or Square account, under
        that company’s terms.
      </p>
    </>
  ) },
  { title: "Classes", content: (
    <>
      <p>
        Sending a class request doesn’t book a class. It’s booked once we’ve agreed on the date and the price with you. Travel,
        lodging and materials cost extra where our{" "}
        <Link className={linkClass} href="/class-pricing-guide">pricing guide</Link> or your invoice says so.
      </p>
      <p>
        Class materials are for the people who attend. Please don’t copy, share or sell them without our permission. We can’t
        promise that a class leads to a license, a job or an exam result.
      </p>
    </>
  ) },
  { title: "Renting a booth from us", content: (
    <p>If you rent a booth from us, your signed rental contract covers it. Where that contract and these terms differ, the contract counts.</p>
  ) },
  { title: "Using our services fairly", content: (
    <>
      <p>Please don’t:</p>
      <ul>
        <li>Break the law or someone else’s rights</li>
        <li>Send spam, or text people who haven’t agreed to it</li>
        <li>Get into accounts or data that aren’t yours</li>
        <li>Disrupt our services, or try to get around their limits or security</li>
        <li>Copy or resell our website, BlendIQ or our content</li>
      </ul>
    </>
  ) },
  { title: "Ending your account", content: (
    <p>
      You can stop using our services at any time, and delete your account in BlendIQ. We may pause or close an account that
      breaks these terms, isn’t paid for, or puts other people at risk. We’ll tell you why unless the law or someone’s safety
      prevents it.
    </p>
  ) },
  { title: "What we can’t promise", content: (
    <p>
      We work to keep our services running and accurate, but we provide them “as is” and “as available”. As far as the law
      allows, we make no warranties about them, including implied warranties of merchantability, fitness for a particular
      purpose and non-infringement.
    </p>
  ) },
  { title: "Our liability", content: (
    <p>
      As far as the law allows, we aren’t liable for indirect or consequential losses, such as lost profits, clients or data.
      Our total liability for a claim is limited to what you paid us in the 12 months before it, or $100 if that’s more. Some
      states don’t allow these limits, so they may not apply to you.
    </p>
  ) },
  { title: "The law that applies", content: (
    <p>Indiana law applies to these terms, without its rules on conflicts of law. If one part of them can’t be enforced, the rest still counts.</p>
  ) },
  { title: "Changes to these terms", content: (
    <p>
      We may update these terms. When we do, we’ll change the date at the top, and we’ll tell you about important changes
      before they apply. If you keep using our services after that, the new terms apply to you.
    </p>
  ) },
  { title: "Contact us", content: <p>Questions about these terms? Email us at {email}.</p> },
];

export default function TermsOfService() {
  return (
    <main className="qbg-section mx-auto max-w-5xl px-5 sm:px-8">
      <h1 className="qbg-title mb-4 text-center">Terms of Service</h1>
      <p className="mb-8 text-center text-sm text-muted-foreground">Last updated: December 2026</p>
      <Card className="rounded-3xl bg-card/90 shadow-sm">
        <CardContent className="p-6 sm:p-10">
          <article className="wrap-anywhere space-y-4 leading-7 text-muted-foreground [&_h2]:text-2xl [&_h2]:font-bold [&_h2]:text-foreground [&_li]:ml-5 [&_strong]:font-semibold [&_strong]:text-foreground [&_ul]:list-disc [&_ul]:space-y-2">
            <p>
              These terms cover the Quantum Beauty Group (“we,” “us,” or “our”) website, our classes and BlendIQ. By using
              them, you agree to these terms.
            </p>
            {sections.map(({ title, content }, index) => (
              <section key={title} className="space-y-4 pt-6">
                <h2>{index + 1}. {title}</h2>
                {content}
              </section>
            ))}
          </article>
        </CardContent>
      </Card>
    </main>
  );
}
