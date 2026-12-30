"use client";

import { useId, useState, type ReactNode } from "react";
import { Lock } from "lucide-react";
import { roleLabel } from "@/lib/organization-roles";
import { formatCents, monthlyPrice, teamCents, teamDiscount, type BillingPeriod } from "@/lib/plan";
import {
  BILLING_CHOICES, BILLING_LABELS, EMPLOYMENT, EMPLOYMENT_TYPES, sharesBook, TERM_ROLE_SUMMARIES, withRules,
  type TeamTerms, type TermRole,
} from "@/lib/team-terms";

/** How many people the salon pays for now, for the cost of a change. `people` is missing when it couldn't be loaded. */
export type SalonCost = { people?: number; every: BillingPeriod; isPaying: boolean };

export function Choices<T extends string>({ name, legend, options, value, label, detail, onChange, locked = false }: {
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
 * The three things the salon chooses for someone, and what they do to its bill before anything is sent.
 * Everyone on a team has Pro, so that isn't one of them.
 */
export function TermsFields({ roles, initial, cost, current, adding = 1, rents = false, onEmployment, children, onlyRents = false }: {
  roles: readonly TermRole[];
  initial: TeamTerms;
  cost: SalonCost;
  /** Set for someone who's already on the team. `hasSeat` is whether the salon pays for them now. */
  current?: { sharesBook: boolean; keepsClients: boolean; billing: string | null; hasSeat: boolean };
  /** How many people are being invited on these terms. */
  adding?: number;
  /** Whether a contract keeps them a booth renter. */
  rents?: boolean;
  onEmployment?: (type: TeamTerms["employment_type"]) => void;
  /** More to choose about how they work, right after that. */
  children?: ReactNode;
  /** Whether they're not joining BlendIQ, so there's no role to have or Pro to pay for. */
  onlyRents?: boolean;
}) {
  const [terms, setTerms] = useState(() => withRules(initial));
  const choose = (change: Partial<TeamTerms>) => setTerms((now) => withRules({ ...now, ...change }));
  const locked = terms.employment_type === "commission";
  const pays = terms.billing === "organization";
  const { people, every, isPaying } = cost;
  const added = Number(pays) * adding - Number(current?.hasSeat ?? false);
  const [before, after] = people === undefined ? [] : [teamCents(people, every), teamCents(people + added, every)];
  const [discount, newDiscount] = [teamDiscount(people ?? 0), teamDiscount((people ?? 0) + added)];
  // The database decides. This only says what to expect.
  const asks = current && (
    (sharesBook(terms) && (!current.sharesBook || !current.keepsClients)) ||
    (!pays && current.billing !== "individual")
  );
  return (
    <div className="space-y-5">
      <Choices
        name="employment_type" legend="Employment type" options={EMPLOYMENT_TYPES} value={terms.employment_type}
        label={(type) => EMPLOYMENT[type].label} locked={rents}
        detail={rents ? "Their rental contract is still running. End it to move them to commission." : EMPLOYMENT[terms.employment_type].summary}
        onChange={(employment_type) => {
          choose({ employment_type });
          onEmployment?.(employment_type);
        }}
      />
      {children}
      {!onlyRents && <>
      <Choices
        name="role" legend="Role" options={roles} value={terms.role} label={roleLabel}
        detail={TERM_ROLE_SUMMARIES[terms.role]} onChange={(role) => choose({ role })}
      />
      <Choices
        name="billing" legend="Who pays for their BlendIQ Pro" options={BILLING_CHOICES} value={terms.billing} locked={locked}
        label={(choice) => BILLING_LABELS[choice]}
        detail={locked ? "The organization always pays for people on commission."
          : pays ? "The salon pays while they’re on the team."
          : "They pay for it themselves, and keep it if they leave."}
        onChange={(billing) => choose({ billing })}
      />
      <div role="status" className="space-y-1 rounded-lg border border-primary/25 bg-primary/5 p-3.5 text-sm">
        <p className="font-semibold">{every === "year" ? "Yearly" : "Monthly"} cost</p>
        {added === 0 || before === undefined || after === undefined ? (
          <p className="tabular-nums">
            {added === 0
              ? `Nothing changes for the salon${before === undefined ? "." : `: ${formatCents(before)} a ${every}.`}`
              : "Couldn’t load what the salon pays now. Billing has the total."}
          </p>
        ) : (
          <>
            <p className="tabular-nums">
              {formatCents(before)} → {formatCents(after)} ({after < before ? "−" : "+"}{formatCents(Math.abs(after - before))} a {every})
            </p>
            <p className="text-muted-foreground">
              {newDiscount === discount
                ? `The team discount stays at ${discount}%, off the salon’s whole bill.`
                : `The team discount goes from ${discount}% to ${newDiscount}%, off the salon’s whole bill.`}
              {adding > 1 && ` That’s once all ${adding} have accepted.`}
            </p>
          </>
        )}
        {!pays && (
          <p className="text-muted-foreground">
            {adding > 1 ? "Each pays" : "They pay"} {monthlyPrice("pro")} a month themselves, unless they already have Pro. The team’s pages open for them once it has started.
          </p>
        )}
        {added > 0 && !isPaying && (
          <p className="text-muted-foreground">
            The salon’s billing isn’t on yet. Nothing is charged, and their Pro doesn’t start, until you turn it on under Billing.
          </p>
        )}
      </div>
      {asks && (
        <p className="text-sm text-muted-foreground">
          {sharesBook(terms)
            ? "This shares their calendar and makes clients they see here the salon’s, so they’ll be asked to accept it first."
            : "They’d pay for their own Pro, so they’ll be asked to accept it first."}
        </p>
      )}
      </>}
    </div>
  );
}
