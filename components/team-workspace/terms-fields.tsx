"use client";

import { useId, useState, type ReactNode } from "react";
import { Lock } from "lucide-react";
import { roleLabel } from "@/lib/organization-roles";
import { formatCents, monthlyPrice, PAID_PLANS, PLANS } from "@/lib/plan";
import {
  BILLING_CHOICES, BILLING_LABELS, EMPLOYMENT, EMPLOYMENT_TYPES, sharesBook, TERM_ROLE_SUMMARIES, termsCents, withRules,
  type TeamTerms, type TermRole,
} from "@/lib/team-terms";

/** What the salon pays now, for the cost of a change. `monthlyCents` is missing when it couldn't be loaded. */
export type SalonCost = { monthlyCents?: number; isPaying: boolean };

function Choices<T extends string>({ name, legend, options, value, label, detail, onChange, locked = false }: {
  name: string;
  legend: string;
  options: readonly T[];
  value: T;
  label: (option: T) => string;
  /** What the chosen one means. */
  detail: ReactNode;
  onChange: (option: T) => void;
  /** Whether the chosen one is the only one that's possible. */
  locked?: boolean;
}) {
  const id = useId();
  return (
    <fieldset aria-describedby={`${id}-detail`} className="min-w-0 space-y-2">
      <legend className="mb-2 flex items-center gap-1.5 text-sm font-semibold">
        {legend}{locked && <Lock className="size-3.5 text-muted-foreground" aria-label="Locked" />}
      </legend>
      <div className="flex flex-wrap gap-2">
        {options.map((option) => (
          <label
            key={option}
            className="flex min-h-11 cursor-pointer items-center gap-2 rounded-lg border border-border px-3.5 text-sm font-medium has-checked:border-primary has-checked:bg-primary/5 has-disabled:cursor-not-allowed has-disabled:text-muted-foreground has-disabled:opacity-60 has-focus-visible:ring-2 has-focus-visible:ring-ring"
          >
            <input
              type="radio" name={name} value={option} checked={option === value} onChange={() => onChange(option)}
              disabled={locked && option !== value} className="size-4 shrink-0 accent-primary"
            />
            {label(option)}
          </label>
        ))}
      </div>
      <p id={`${id}-detail`} className="text-sm text-muted-foreground">{detail}</p>
    </fieldset>
  );
}

/**
 * The four things the salon chooses for someone, and what they do to its monthly cost before anything
 * is sent. `seatCents` is what it pays for this person now.
 */
export function TermsFields({ roles, initial, cost, seatCents = 0, current }: {
  roles: readonly TermRole[];
  initial: TeamTerms;
  cost: SalonCost;
  seatCents?: number;
  /** Set for someone who's already on the team. */
  current?: { sharesBook: boolean; keepsClients: boolean; billing: string | null; membership: string | null };
}) {
  const [terms, setTerms] = useState(() => withRules(initial));
  const choose = (change: Partial<TeamTerms>) => setTerms((now) => withRules({ ...now, ...change }));
  const locked = terms.employment_type === "commission";
  const pays = terms.billing === "organization";
  const change = termsCents(terms) - seatCents;
  const { monthlyCents: before, isPaying } = cost;
  // The database decides. This only says what to expect.
  const asks = current && (
    (sharesBook(terms) && (!current.sharesBook || !current.keepsClients)) ||
    (!pays && (current.billing !== "individual" || (terms.membership === "pro" && current.membership !== "pro")))
  );
  return (
    <div className="space-y-5">
      <Choices
        name="employment_type" legend="Employment type" options={EMPLOYMENT_TYPES} value={terms.employment_type}
        label={(type) => EMPLOYMENT[type].label} detail={EMPLOYMENT[terms.employment_type].summary}
        onChange={(employment_type) => choose({ employment_type })}
      />
      <Choices
        name="role" legend="Role" options={roles} value={terms.role} label={roleLabel}
        detail={TERM_ROLE_SUMMARIES[terms.role]} onChange={(role) => choose({ role })}
      />
      <Choices
        name="membership" legend="Membership" options={PAID_PLANS} value={terms.membership} label={(plan) => PLANS[plan].name}
        detail={`${monthlyPrice(terms.membership)} a month. ${terms.membership === "pro"
          ? "Everything in Plus, with automatic texts and no limit on photos."
          : "Waitlist, Backbar Butler, documents and receipts."}`}
        onChange={(membership) => choose({ membership })}
      />
      <Choices
        name="billing" legend="Billing responsibility" options={BILLING_CHOICES} value={terms.billing} locked={locked}
        label={(choice) => BILLING_LABELS[choice]}
        detail={locked ? "The organization always pays for people on commission."
          : pays ? "The salon pays while they’re on the team."
          : "They pay for it themselves, and keep it if they leave."}
        onChange={(billing) => choose({ billing })}
      />
      <div role="status" className="space-y-1 rounded-lg border border-primary/25 bg-primary/5 p-3.5 text-sm">
        <p className="font-semibold">Monthly cost</p>
        <p className="tabular-nums">
          {change === 0
            ? `Nothing changes for the salon${before === undefined ? "." : `: ${formatCents(before)} a month.`}`
            : `${before === undefined ? "" : `${formatCents(before)} → ${formatCents(before + change)} `}(${change < 0 ? "−" : "+"}${formatCents(Math.abs(change))} a month)`}
        </p>
        {!pays && (
          <p className="text-muted-foreground">
            They pay {monthlyPrice(terms.membership)} a month themselves, unless they already have {PLANS[terms.membership].name}.
          </p>
        )}
        {change > 0 && !isPaying && (
          <p className="text-muted-foreground">
            The salon’s billing isn’t on yet. Nothing is charged, and their plan doesn’t start, until you turn it on under Billing.
          </p>
        )}
      </div>
      {asks && (
        <p className="text-sm text-muted-foreground">
          {sharesBook(terms)
            ? "This shares their calendar and makes clients they see here the salon’s, so they’ll be asked to accept it first."
            : "They’d pay for their own plan, so they’ll be asked to accept it first."}
        </p>
      )}
    </div>
  );
}
