"use client";

import { useState, type ReactNode } from "react";
import CheckoutForm from "@/components/checkout/CheckoutForm";
import { BILLING_PERIODS, describeTeam, formatCents, offersYearly, teamCents, type BillingPeriod } from "@/lib/plan";
import { showToast } from "@/lib/toasts";
import { finishTeamPlan, startTeamPlan } from "./actions";

/** Choosing how often the salon pays for its team, and paying, in place. */
export function TeamCheckout({ organizationId, people, children }: { organizationId: string; people: number; children: ReactNode }) {
  const [every, setEvery] = useState<BillingPeriod>("month");
  const [message, setMessage] = useState("");
  if (message) return <p className="font-medium">{message}</p>;
  const saving = teamCents(people, "month") * 12 - teamCents(people, "year");
  return (
    <div className="space-y-5">
      {offersYearly() && (
        <fieldset className="flex flex-wrap gap-2">
          <legend className="mb-2 text-sm font-semibold">How often the salon pays</legend>
          {BILLING_PERIODS.map((period) => (
            <label
              key={period}
              className="flex min-h-11 cursor-pointer items-center gap-2 rounded-lg border border-border px-3.5 text-sm font-medium has-checked:border-primary has-checked:bg-primary/5 has-focus-visible:ring-2 has-focus-visible:ring-ring"
            >
              <input
                type="radio" name="every" value={period} checked={period === every} onChange={() => setEvery(period)}
                className="size-4 shrink-0 accent-primary"
              />
              {period === "month" ? "Monthly" : `Yearly${saving > 0 ? `, save ${formatCents(saving)} a year` : ""}`}
            </label>
          ))}
        </fieldset>
      )}
      <p aria-live="polite">
        <strong className="text-2xl tabular-nums">{formatCents(teamCents(people, every))}</strong> every {every}
        <span className="block text-sm text-muted-foreground">{describeTeam(people, every)}</span>
      </p>
      {children}
      <p className="text-sm text-muted-foreground">
        {every === "year"
          ? "When someone the salon pays for joins, you pay for the rest of their year right away. When someone leaves, what’s left of theirs comes off your next bill."
          : "When someone the salon pays for joins or leaves, your next bill makes up the difference."}
      </p>
      {/* A checkout that's open is for the period it was opened with. */}
      <CheckoutForm
        key={every}
        start={() => startTeamPlan(organizationId, every)}
        startLabel="Continue to payment"
        collectContact
        onComplete={async (sessionId) => {
          // The page then shows the plan instead of this.
          const result = await finishTeamPlan(organizationId, sessionId).catch(() => null);
          const said = result?.success ?? "Your payment went through. Refresh this page in a moment to see your plan.";
          setMessage(said);
          showToast(said, result?.success ? "success" : "warning");
        }}
      />
    </div>
  );
}
